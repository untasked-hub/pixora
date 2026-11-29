<?php

namespace App\Services\Render;

use Symfony\Component\Process\Exception\ExceptionInterface;
use Symfony\Component\Process\Process;

final class RsvgPngRasterizer implements PngRasterizerInterface
{
    public static function dimensions(RenderedSvg $svg, int $scale): array
    {
        $factor = min(max(1, min(3, $scale)), 4096 / max($svg->width, $svg->height));

        return [(int) round($svg->width * $factor), (int) round($svg->height * $factor)];
    }

    public function rasterize(RenderedSvg $svg, int $scale = 1): string
    {
        $bytes = $this->convertSvg($svg, $scale);
        if (! str_starts_with($bytes, "\x89PNG\r\n\x1a\n")) {
            throw new RenderException('invalid_png', 'The rasterizer did not return a PNG image.');
        }

        return $bytes;
    }

    private function convertSvg(RenderedSvg $svg, int $scale): string
    {
        [$width, $height] = self::dimensions($svg, $scale);

        return $this->convert(
            new Process(['rsvg-convert', '-f', 'png', '-w', (string) $width, '-h', (string) $height], input: $svg->svg, timeout: 15),
            'The SVG could not be converted.',
        );
    }

    private function convert(Process $process, string $message): string
    {
        try {
            $process->mustRun();
        } catch (ExceptionInterface) {
            throw new RenderException('rasterization_failed', $message);
        }

        return $process->getOutput();
    }
}
