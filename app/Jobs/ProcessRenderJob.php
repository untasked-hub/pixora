<?php

namespace App\Jobs;

use App\Models\DesignAsset;
use App\Models\RenderJob;
use App\Services\Render\PngRasterizerInterface;
use App\Services\Render\RenderException;
use App\Services\Render\RasterEncoding;
use App\Services\Render\PdfWriter;
use App\Services\Render\RsvgPngRasterizer;
use App\Services\Render\SvgRenderer;
use App\Services\Storage\AssetStorage;
use Illuminate\Container\Attributes\Give;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessRenderJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;
    public int $timeout = 30;
    public bool $failOnTimeout = true;

    public function __construct(public string $renderJobId) {}

    public function handle(
        SvgRenderer $renderer,
        #[Give(RsvgPngRasterizer::class)] PngRasterizerInterface $rasterizer,
        AssetStorage $storage,
    ): void {
        $job = RenderJob::with('design')->find($this->renderJobId);
        if (! $job) {
            return;
        }
        $claim = RenderJob::whereKey($job->id)->where(function ($query) {
            $query->where('status', RenderJob::QUEUED);
            if ($this->attempts() > 1) {
                // A database reservation can expire after a worker is killed mid-render.
                $query->orWhere(fn ($stale) => $stale->where('status', RenderJob::PROCESSING)
                    ->where('started_at', '<', now()->subSeconds($this->timeout)));
            }
        });
        if (! $claim->update(['status' => RenderJob::PROCESSING, 'started_at' => now()])) {
            return;
        }

        try {
            // The snapshot contains the requested pages and asset grants captured at its revision.
            $design = $job->design;
            $design->setRelation('assets', new Collection(
                array_map(static fn ($id) => new DesignAsset(['id' => $id]), $job->snapshot['assets'])
            ));
            $document = $job->snapshot['document'];
            $quality = $job->snapshot['quality'] ?? 90;
            $transparent = ($job->snapshot['transparent'] ?? false) && in_array($job->format, ['png', 'webp', 'svg'], true);
            $svg = $renderer->render($document, 0, $design, $transparent);
            [$width, $height] = $job->format === 'svg'
                ? [$svg->width, $svg->height]
                : RsvgPngRasterizer::dimensions($svg, $job->scale);
            [$bytes, $mime] = match ($job->format) {
                'png' => [$rasterizer->rasterize($svg, $job->scale), 'image/png'],
                'jpeg', 'webp' => [
                    RasterEncoding::convert($rasterizer->rasterize($svg, $job->scale), $job->format, $quality),
                    'image/'.$job->format,
                ],
                'pdf' => [PdfWriter::write(
                    array_map(
                        fn ($index) => RasterEncoding::convert($rasterizer->rasterize(
                            $index === 0 ? $svg : $renderer->render($document, $index, $design), $job->scale,
                        ), 'jpeg', 90),
                        array_keys($document['pages']),
                    ),
                    $svg->width, $svg->height, $width, $height,
                ), 'application/pdf'],
                'svg' => [$svg->svg, 'image/svg+xml'],
            };
            $extension = $job->format === 'jpeg' ? 'jpg' : $job->format;
            $key = "renders/{$job->design_id}/{$job->id}.{$extension}";
            if (! $storage->write($key, $bytes, $mime)) {
                throw new RenderException('storage_failed', 'The render artifact could not be stored.');
            }
            $job->update([
                'status' => RenderJob::SUCCEEDED, 'storage_key' => $key, 'content_type' => $mime,
                'byte_size' => strlen($bytes), 'width' => $width, 'height' => $height,
                'sha256' => hash('sha256', $bytes), 'finished_at' => now(),
            ]);
        } catch (RenderException $error) {
            $this->markFailed($error->errorCode, $error->getMessage());
        } catch (Throwable) {
            $this->markFailed('render_failed', 'The render could not be completed.');
        }
    }

    public function failed(?Throwable $error): void
    {
        $this->markFailed('render_failed', 'The render could not be completed.');
    }

    private function markFailed(string $code, string $message): void
    {
        RenderJob::whereKey($this->renderJobId)->whereIn('status', [RenderJob::QUEUED, RenderJob::PROCESSING])
            ->update(['status' => RenderJob::FAILED, 'error_code' => $code, 'error_message' => $message, 'finished_at' => now()]);
    }
}
