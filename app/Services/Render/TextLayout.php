<?php

namespace App\Services\Render;

final class TextLayout
{
    private static function characters(string $text): array
    {
        return preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY);
    }

    public static function lines(array $element, ?float $size = null): array
    {
        $size ??= self::size($element);
        $spacing = $element['letterSpacing'] ?? 0;
        $bold = ($element['weight'] ?? 400) >= 700 ? 1.06 : 1;
        $mono = in_array($element['font'] ?? '', ['JetBrains Mono', 'monospace'], true);
        $advance = static function (string $char) use ($mono, $size, $bold): float {
            $factor = match (true) {
                $mono => 0.6,
                $char === ' ' || $char === "\t" => 0.26,
                str_contains("iIl1|!.,;:'\"".chr(96), $char) => 0.3,
                str_contains('fjrt()[]{}-/'.chr(92), $char) => 0.38,
                str_contains('mwMWGOQD@#%&', $char) => 0.78,
                $char >= 'A' && $char <= 'Z' => 0.66,
                default => 0.54,
            };

            return $size * $factor * $bold;
        };
        $out = [];
        $width = $element['w'];
        foreach (explode("\n", self::text($element)) as $paragraph) {
            $words = preg_split('/[\p{Z}\x{0009}-\x{000D}\x{FEFF}]+/u', $paragraph, -1, PREG_SPLIT_NO_EMPTY);
            if ($words === []) {
                $out[] = '';
                continue;
            }
            $line = '';
            $lineWidth = 0;
            foreach ($words as $word) {
                $chars = self::characters($word);
                $wordWidth = array_sum(array_map($advance, $chars)) + (count($chars) - 1) * $spacing;
                $candidate = $lineWidth + $advance(' ') + 2 * $spacing + $wordWidth;
                if ($line !== '' && $candidate <= $width) {
                    $line .= ' '.$word;
                    $lineWidth = $candidate;
                    continue;
                }
                if ($line !== '') {
                    $out[] = $line;
                }
                $line = '';
                $lineWidth = 0;
                if ($wordWidth <= $width) {
                    $line = $word;
                    $lineWidth = $wordWidth;
                    continue;
                }
                foreach ($chars as $char) {
                    $next = $advance($char) + ($line === '' ? 0 : $lineWidth + $spacing);
                    if ($line !== '' && $next > $width) {
                        $out[] = $line;
                        $line = '';
                        $next = $advance($char);
                    }
                    $line .= $char;
                    $lineWidth = $next;
                }
            }
            $out[] = $line;
        }

        return $out;
    }

    private static function text(array $element): string
    {
        $text = $element['text'] ?? '';

        return match ($element['textTransform'] ?? '') {
            'uppercase' => mb_strtoupper($text, 'UTF-8'),
            'lowercase' => mb_strtolower($text, 'UTF-8'),
            'capitalize' => preg_replace_callback('/\b\w/', static fn ($match) => strtoupper($match[0]), $text),
            default => $text,
        };
    }

    public static function size(array $element): float
    {
        $size = $element['size'] ?? 32;
        if (! ($element['fitText'] ?? false)) {
            return $size;
        }
        $lines = explode("\n", self::text($element));
        $longest = max(1, ...array_map(static fn ($line) => mb_strlen($line, 'UTF-8'), $lines));
        $glyph = 0.6 * (($element['weight'] ?? 400) >= 700 ? 1.08 : 1);
        $byWidth = ($element['w'] - $longest * ($element['letterSpacing'] ?? 0)) / ($longest * $glyph);
        $byHeight = $element['h'] / (($element['lineHeight'] ?? 1.2) * (count($lines) - 1) + 1);

        return max(8, min($size, floor(min($byWidth, $byHeight))));
    }
}
