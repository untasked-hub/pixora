<?php

namespace App\Http\Controllers;

use App\Http\Responses\ApiError;
use App\Jobs\ProcessRenderJob;
use App\Models\Design;
use App\Models\RenderJob;
use App\Policies\DesignPolicy;
use App\Policies\RenderJobPolicy;
use App\Services\ApiIdempotency;
use App\Services\DocumentVersionService;
use App\Services\Storage\AssetStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RenderJobApiController extends Controller
{
    public function __construct(
        private DesignPolicy $designPolicy,
        private RenderJobPolicy $jobPolicy,
    ) {}

    public function store(Request $request, Design $design, ApiIdempotency $idempotency): JsonResponse
    {
        abort_unless($this->designPolicy->view($request->user(), $design), 403);

        $response = $idempotency->run($request, 'designs.renders:'.$design->id, function () use ($request, $design) {
            return DB::transaction(function () use ($request, $design) {
                $design = Design::whereKey($design->id)->lockForUpdate()->firstOrFail();
                abort_unless($this->designPolicy->view($request->user(), $design), 403);
                $document = DocumentVersionService::normalize($design->document);
                $data = $request->validate([
                    'format' => 'sometimes|in:png,jpeg,webp,pdf,svg',
                    'page_index' => 'sometimes|integer|min:0|max:'.(count($document['pages']) - 1),
                    'scale' => 'sometimes|integer|between:1,3',
                    'quality' => 'sometimes|integer|between:1,100',
                    'transparent' => 'sometimes|boolean',
                ]);
                $pageIndex = (int) ($data['page_index'] ?? 0);
                $format = $data['format'] ?? 'png';
                if ($format !== 'pdf' || isset($data['page_index'])) {
                    $document['pages'] = [$document['pages'][$pageIndex]];
                }
                $ids = [];
                foreach ($document['pages'] as $page) {
                    $ids = array_merge($ids, array_column(array_filter($page['elements'], static fn ($e) => $e['type'] === 'image'), 'fileId'));
                }
                $job = RenderJob::create([
                    'id' => (string) Str::ulid(), 'design_id' => $design->id, 'user_id' => $request->user()->id,
                    'design_revision' => $design->revision, 'format' => $format, 'page_index' => $pageIndex,
                    'scale' => (int) ($data['scale'] ?? 1), 'status' => RenderJob::QUEUED,
                    'snapshot' => [
                        'document' => $document,
                        'assets' => $design->assets()->whereIn('design_assets.id', $ids)->pluck('design_assets.id')->all(),
                        'quality' => (int) ($data['quality'] ?? 90),
                        'transparent' => (bool) ($data['transparent'] ?? false),
                    ],
                ]);
                ProcessRenderJob::dispatch($job->id)->afterCommit();

                return response()->json(['data' => $this->resource($job)], 202);
            });
        });

        return $response->header('Location', '/api/v1/renders/'.$response->getData()->data->id);
    }

    public function index(Request $request, Design $design): JsonResponse
    {
        abort_unless($this->designPolicy->view($request->user(), $design), 403);

        return response()->json(['data' => RenderJob::where('design_id', $design->id)->where('user_id', $request->user()->id)
            ->latest()->orderByDesc('id')->limit(50)->get()->map($this->resource(...))]);
    }

    public function show(Request $request, RenderJob $renderJob): JsonResponse
    {
        abort_unless($this->jobPolicy->view($request->user(), $renderJob), 403);

        return response()->json(['data' => $this->resource($renderJob)]);
    }

    public function artifact(Request $request, RenderJob $renderJob, AssetStorage $storage): Response
    {
        abort_unless($this->jobPolicy->download($request->user(), $renderJob), 403);
        if ($renderJob->status !== RenderJob::SUCCEEDED) {
            ApiError::fail(409, 'render_not_ready', 'The render artifact is unavailable.');
        }
        $bytes = $storage->read($renderJob->storage_key);
        abort_if($bytes === null, 404);
        $extension = $renderJob->format === 'jpeg' ? 'jpg' : $renderJob->format;
        $filename = "design-{$renderJob->design_id}-rev{$renderJob->design_revision}-p{$renderJob->page_index}.{$extension}";
        $response = response($bytes, 200, [
            'Content-Type' => $renderJob->content_type,
            'Cache-Control' => 'private, max-age=3600',
            'Content-Disposition' => 'inline; filename="'.$filename.'"',
            'Content-Security-Policy' => "default-src 'none'; img-src data:; sandbox",
            'X-Content-Type-Options' => 'nosniff',
        ])->setEtag($renderJob->sha256);
        $response->isNotModified($request);

        return $response;
    }

    private function resource(RenderJob $job): array
    {
        return $job->toArray() + array_fill_keys([
            'content_type', 'byte_size', 'width', 'height', 'sha256', 'error_code', 'error_message', 'started_at', 'finished_at',
        ], null) + [
            'download_url' => $job->status === RenderJob::SUCCEEDED ? '/api/v1/renders/'.$job->id.'/artifact' : null,
        ];
    }
}
