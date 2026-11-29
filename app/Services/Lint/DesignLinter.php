<?php

namespace App\Services\Lint;

use App\Services\Render\TextLayout;

final class DesignLinter
{
    public function lint(array $document, ?int $pageIndex = null): array
    {
        $issues = [];
        ['width' => $width, 'height' => $height] = $document;
        $margin = self::clamp(round(min($width, $height) * 0.04), 16, 48);
        foreach ($document['pages'] as $index => $page) {
            if ($pageIndex !== null && $index !== $pageIndex) {
                continue;
            }
            foreach ($page['elements'] as $layer => $element) {
                if (($element['visible'] ?? true) === false) {
                    continue;
                }
                ['id' => $id, 'x' => $x, 'y' => $y, 'w' => $w, 'h' => $h] = $element;
                $add = static function ($code, $severity, $message, $metrics, $fix) use (&$issues, $id, $page, $index) {
                    $issues[] = [
                        'code' => $code, 'severity' => $severity, 'page_id' => $page['id'],
                        'page_index' => $index, 'element_id' => $id, 'message' => $message,
                        'metrics' => $metrics, 'suggested_fix' => $fix + ['element_id' => $id],
                    ];
                };
                $outside = $x < -0.5 || $y < -0.5 || $x + $w > $width + 0.5 || $y + $h > $height + 0.5;
                if ($outside) {
                    $fix = $w > $width || $h > $height
                        ? ['op' => 'resize_element', 'width' => min($w, $width), 'height' => min($h, $height)]
                        : ['op' => 'move_element', 'x' => self::clamp($x, 0, $width - $w), 'y' => self::clamp($y, 0, $height - $h)];
                    $add('out_of_bounds', 'error', 'Layer extends beyond the canvas.', ['x' => $x, 'y' => $y, 'width' => $w, 'height' => $h], $fix);
                }
                if ($element['type'] !== 'text') {
                    continue;
                }
                $background = $page['bg'];
                for ($i = $layer - 1; $i >= 0; $i--) {
                    $shape = $page['elements'][$i];
                    if (self::covers($shape, $x + $w / 2, $y + $h / 2)) {
                        $background = $shape['fill'];
                        break;
                    }
                }
                $ratio = self::contrast($element['fill'], $background);
                $size = TextLayout::size($element);
                $threshold = $size >= 24 || ($size >= 18.67 && ($element['weight'] ?? 400) >= 700) ? 3 : 4.5;
                if ($ratio < $threshold) {
                    $color = self::contrast('#0f172a', $background) >= self::contrast('#ffffff', $background) ? '#0f172a' : '#ffffff';
                    $add('low_contrast', $ratio < 3 ? 'error' : 'warning', 'Text contrast is below the WCAG AA threshold.',
                        ['ratio' => round($ratio, 2), 'threshold' => $threshold, 'background' => $background],
                        ['op' => 'set_text_color', 'color' => $color]);
                }
                $lines = count(TextLayout::lines($element, $size));
                $required = $size + ($lines - 1) * $size * ($element['lineHeight'] ?? 1.2);
                if ($required > $h + 2) {
                    $requiredHeight = ceil($required);
                    $add('text_clipped', 'warning', 'Wrapped text is taller than its layer.', ['lines' => $lines, 'required_height' => $requiredHeight],
                        ['op' => 'resize_element', 'width' => $w, 'height' => min($requiredHeight, max(1, $height - max(0, $y)))]);
                }
                if (! $outside && ($x < $margin || $y < $margin || $x + $w > $width - $margin || $y + $h > $height - $margin)) {
                    $inset = static fn ($value, $available) => self::clamp($value, min($margin, $available / 2), max($available - $margin, $available / 2));
                    $add('safe_margin', 'warning', 'Text is close to the canvas edge.', ['margin' => $margin],
                        ['op' => 'move_element', 'x' => $inset($x, $width - $w), 'y' => $inset($y, $height - $h)]);
                }
            }
        }
        usort($issues, static fn ($a, $b) => [$a['page_index'], $a['severity'], $a['element_id'], $a['code']]
            <=> [$b['page_index'], $b['severity'], $b['element_id'], $b['code']]);

        return $issues;
    }

    private static function clamp(float $value, float $low, float $high): float
    {
        return max($low, min($high, $value));
    }

    private static function covers(array $shape, float $x, float $y): bool
    {
        if (($shape['visible'] ?? true) === false || (float) $shape['opacity'] !== 1.0 || ! in_array($shape['type'], ['rect', 'ellipse'], true)) {
            return false;
        }
        $angle = $shape['rotation'] * M_PI / 180;
        $a = $shape['w'] / 2;
        $b = $shape['h'] / 2;
        $dx = $x - $shape['x'] - $a;
        $dy = $y - $shape['y'] - $b;
        $u = abs($dx * cos($angle) + $dy * sin($angle));
        $v = abs(-$dx * sin($angle) + $dy * cos($angle));
        if ($shape['type'] === 'ellipse') {
            return ($u / $a) ** 2 + ($v / $b) ** 2 <= 1;
        }
        $r = min($shape['radius'] ?? 0, $a, $b);

        return $u <= $a && $v <= $b && max(0, $u - $a + $r) ** 2 + max(0, $v - $b + $r) ** 2 <= $r ** 2;
    }

    private static function contrast(string $foreground, string $background): float
    {
        $luminance = static function (string $hex): float {
            $channels = array_map(static function ($pair) {
                $s = hexdec($pair) / 255;

                return $s <= 0.03928 ? $s / 12.92 : (($s + 0.055) / 1.055) ** 2.4;
            }, str_split(substr($hex, 1), 2));

            return 0.2126 * $channels[0] + 0.7152 * $channels[1] + 0.0722 * $channels[2];
        };
        $a = $luminance($foreground);
        $b = $luminance($background);

        return (max($a, $b) + 0.05) / (min($a, $b) + 0.05);
    }
}
