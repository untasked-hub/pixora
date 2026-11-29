<?php

namespace App\Services\Render;

final class PdfWriter
{
    /** @param list<string> $images JPEG streams, in page order */
    public static function write(array $images, int $width, int $height, int $pixelWidth, int $pixelHeight): string
    {
        $pointsWide = $width * 0.75;
        $pointsHigh = $height * 0.75;
        $kids = [];
        $objects = ['<< /Type /Catalog /Pages 2 0 R >>', ''];

        foreach ($images as $image) {
            $page = count($objects) + 1;
            $xObject = $page + 1;
            $contents = $page + 2;
            $kids[] = "$page 0 R";
            $objects[] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 $pointsWide $pointsHigh] "
                ."/Resources << /XObject << /Im0 $xObject 0 R >> >> /Contents $contents 0 R >>";
            $objects[] = self::stream($image, "/Type /XObject /Subtype /Image /Width $pixelWidth /Height $pixelHeight "
                .'/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode');
            $objects[] = self::stream("q\n$pointsWide 0 0 $pointsHigh 0 0 cm\n/Im0 Do\nQ\n");
        }

        $objects[1] = '<< /Type /Pages /Count '.count($kids).' /Kids ['.implode(' ', $kids).'] >>';
        $pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
        $xref = "0000000000 65535 f \n";
        foreach ($objects as $index => $object) {
            $xref .= sprintf("%010d 00000 n \n", strlen($pdf));
            $pdf .= ($index + 1)." 0 obj\n$object\nendobj\n";
        }

        $offset = strlen($pdf);
        $size = count($objects) + 1;

        return $pdf."xref\n0 $size\n".$xref."trailer\n<< /Size $size /Root 1 0 R >>\nstartxref\n$offset\n%%EOF\n";
    }

    private static function stream(string $bytes, string $dictionary = ''): string
    {
        return "<< $dictionary /Length ".strlen($bytes)." >>\nstream\n".$bytes."\nendstream";
    }
}
