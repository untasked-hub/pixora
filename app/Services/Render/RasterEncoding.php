<?php

namespace App\Services\Render;

final class RasterEncoding
{
    public static function convert(string $png, string $format, int $quality): string
    {
        $image = @imagecreatefromstring($png);
        if ($image === false) {
            throw new RenderException('invalid_png', 'The PNG could not be decoded.');
        }

        if ($format === 'jpeg') {
            $opaque = imagecreatetruecolor(imagesx($image), imagesy($image));
            imagefill($opaque, 0, 0, imagecolorallocate($opaque, 255, 255, 255));
            imagecopy($opaque, $image, 0, 0, 0, 0, imagesx($image), imagesy($image));
            $image = $opaque;
        } else {
            imagepalettetotruecolor($image);
            imagesavealpha($image, true);
        }

        ob_start();
        try {
            $success = $format === 'jpeg' ? imagejpeg($image, null, $quality) : imagewebp($image, null, $quality);
            $bytes = ob_get_contents();
        } finally {
            ob_end_clean();
        }

        if (! $success || ! $bytes) {
            throw new RenderException('encoding_failed', 'The raster image could not be encoded.');
        }

        return $bytes;
    }
}
