<?php

namespace App\Services;

final class BrandKitApplier
{
    public static function apply(array $document, array $kit, ?string $pageId = null): array
    {
        $palette = array_column($kit['colors'], 'hex');
        foreach ($document['pages'] as &$page) {
            if ($pageId !== null && $page['id'] !== $pageId) {
                continue;
            }

            $text = null;
            $accent = $palette[1] ?? $palette[0] ?? null;
            if ($palette !== []) {
                $page['bg'] = $palette[0];
                $page['gradient'] = false;
                $page['pattern'] = 'none';
                $text = self::readableText($page['bg'], $palette[2] ?? $accent);
            }
            foreach ($page['elements'] as &$element) {
                if ($element['locked'] ?? false) {
                    continue;
                }

                if ($element['type'] === 'text') {
                    $element['font'] = $kit['fonts'][($element['size'] ?? 16) >= 32 ? 'heading' : 'body'];
                    $element['fill'] = $text ?? $element['fill'];
                } elseif ($element['type'] !== 'image' && $accent !== null) {
                    $element['fill'] = $accent;
                }
            }
            unset($element);
        }
        unset($page);

        return $document;
    }

    private static function readableText(string $background, string $preferred): string
    {
        $bg = self::luminance($background) + 0.05;
        $fg = self::luminance($preferred) + 0.05;

        return max($bg, $fg) / min($bg, $fg) >= 4.5
            ? $preferred
            : (1.05 / $bg >= $bg / 0.05 ? '#ffffff' : '#000000');
    }

    private static function luminance(string $hex): float
    {
        $channel = static function (int $offset) use ($hex): float {
            $value = hexdec(substr($hex, $offset, 2)) / 255;

            return $value <= 0.03928 ? $value / 12.92 : (($value + 0.055) / 1.055) ** 2.4;
        };

        return 0.2126 * $channel(1) + 0.7152 * $channel(3) + 0.0722 * $channel(5);
    }
}
