<?php

namespace App\Services\Render;

use App\Models\Design;
use Illuminate\Container\Attributes\Give;

final class SvgRenderer
{
    public function __construct(
        #[Give(StorageAssetResolver::class)] private AssetResolverInterface $assets,
        #[Give(SystemFontResolver::class)] private FontResolverInterface $fonts,
    ) {}

    public function render(array $document, int $pageIndex = 0, ?Design $design = null, bool $transparent = false): RenderedSvg
    {
        $page = $document['pages'][$pageIndex] ?? throw new RenderException('invalid_page', 'The requested page does not exist.');
        ['width' => $width, 'height' => $height] = $document;
        $svg = self::tag('svg', ['xmlns' => 'http://www.w3.org/2000/svg', 'width' => $width, 'height' => $height,
            'viewBox' => "0 0 $width $height"], $this->page($page, $design, $transparent));

        return new RenderedSvg($svg, $width, $height);
    }

    private function page(array $page, ?Design $design, bool $transparent): string
    {
        $fill = $page['bg'];
        $markup = '';
        if (! $transparent && ($page['gradient'] ?? false)) {
            $markup = '<defs><linearGradient id="background" x2="1" y2="1">'
                .self::tag('stop', ['stop-color' => $fill])
                .self::tag('stop', ['offset' => 1, 'stop-color' => $page['bg2'] ?? '#ffffff'])
                .'</linearGradient></defs>';
            $fill = 'url(#background)';
        }
        if (! $transparent) {
            $markup .= self::tag('rect', ['width' => '100%', 'height' => '100%', 'fill' => $fill]);
        }
        if ($page['patternExport'] ?? false) {
            $markup .= $this->pattern($page);
        }
        $imageBudget = 20 * 1024 * 1024;
        foreach ($page['elements'] as $index => $element) {
            if (($element['visible'] ?? true) !== false) {
                $markup .= $this->element($element, $index, $design, $imageBudget);
            }
        }

        return $markup;
    }

    private function element(array $e, int $index, ?Design $design, int &$imageBudget): string
    {
        ['x' => $x, 'y' => $y, 'w' => $w, 'h' => $h, 'fill' => $fill] = $e;
        $cx = $x + $w / 2;
        $cy = $y + $h / 2;
        $sx = ($e['flipX'] ?? false) ? -1 : 1;
        $sy = ($e['flipY'] ?? false) ? -1 : 1;
        $transform = "rotate({$e['rotation']} $cx $cy)";
        if ($sx === -1 || $sy === -1) {
            $transform .= " translate($cx $cy) scale($sx $sy) translate(".(-$cx).' '.(-$cy).')';
        }
        $box = ['x' => $x, 'y' => $y, 'width' => $w, 'height' => $h];
        $shape = $this->shape($e, $box, $index, $design, $imageBudget);
        if ($shape === '') {
            return '';
        }
        $markup = self::tag('g', ['transform' => $transform, 'opacity' => $e['opacity']], $shape);
        if ($e['shadow'] ?? false) {
            $filter = self::tag('feDropShadow', ['dx' => $e['shadowOffsetX'] ?? 0, 'dy' => $e['shadowOffsetY'] ?? 8,
                'stdDeviation' => ($e['shadowBlur'] ?? 12) / 2, 'flood-color' => $e['shadowColor'] ?? '#0f172a', 'flood-opacity' => 0.35]);
            $markup = "<defs><filter id=\"shadow-$index\" x=\"-50%\" y=\"-50%\" width=\"200%\" height=\"200%\">$filter</filter></defs>"
                .self::tag('g', ['filter' => "url(#shadow-$index)"], $markup);
        }

        return $markup;
    }

    private function shape(array $e, array $box, int $index, ?Design $design, int &$imageBudget): string
    {
        ['x' => $x, 'y' => $y, 'width' => $w, 'height' => $h] = $box;
        $fill = $e['fill'];
        if ($e['type'] === 'text') {
            $size = TextLayout::size($e);
            [$anchor, $offset] = match ($e['align'] ?? '') {
                'center' => ['middle', $w / 2], 'right' => ['end', $w], default => ['start', 0],
            };
            $lines = '';
            foreach (TextLayout::lines($e, $size) as $line => $text) {
                $lines .= self::tag('tspan', ['x' => $x + $offset, 'dy' => $line === 0 ? 0 : $size * ($e['lineHeight'] ?? 1.2)],
                    $text === '' ? '&#160;' : self::escape($text));
            }

            return self::tag('text', ['x' => $x + $offset, 'y' => $y, 'fill' => $fill,
                'font-family' => $this->fonts->resolve($e['font'] ?? 'Arial'), 'font-size' => $size,
                'font-weight' => $e['weight'] ?? 400, 'font-style' => ($e['fontStyle'] ?? '') === 'italic' ? 'italic' : 'normal',
                'letter-spacing' => $e['letterSpacing'] ?? 0, 'text-anchor' => $anchor, 'dominant-baseline' => 'hanging'], $lines);
        }
        if ($e['type'] === 'image') {
            if ($imageBudget <= 0 || ($uri = $this->assets->resolve($e, $design)) === null || strlen($uri) > $imageBudget) {
                return '';
            }
            $imageBudget -= strlen($uri);

            return $this->image($e, $box, $uri, $index);
        }
        if ($e['type'] === 'sticker') {
            static $catalog = null;
            $catalog ??= array_column(json_decode(file_get_contents(resource_path('stickers.json')), true, flags: JSON_THROW_ON_ERROR), null, 'id');
            $icon = $catalog[$e['iconId'] ?? ''] ?? null;
            if ($icon === null) {
                return '';
            }

            return self::tag('svg', $box + ['viewBox' => $icon['viewBox'] ?? '0 0 24 24', 'fill' => 'none', 'stroke' => $fill,
                'stroke-width' => 1.8, 'stroke-linecap' => 'round', 'stroke-linejoin' => 'round'],
                implode('', array_map(static fn ($path) => self::tag('path', ['d' => $path]), $icon['paths'])));
        }
        $sw = max(0, min($e['strokeWidth'] ?? 0, 40, $w / 2, $h / 2));
        $paint = ['fill' => $fill] + ($sw > 0 ? ['stroke' => $e['strokeColor'] ?? '#0f172a', 'stroke-width' => $sw] : []);
        $points = match ($e['type']) {
            'triangle' => '50,0 100,100 0,100',
            'star' => '50,0 62,35 100,38 72,62 81,100 50,77 19,100 28,62 0,38 38,35',
            'arrow' => '0,37 62,37 62,0 100,50 62,100 62,63 0,63',
            default => null,
        };
        if ($points !== null) {
            return self::tag('svg', $box + ['viewBox' => '0 0 100 100', 'preserveAspectRatio' => 'none'],
                self::tag('polygon', ['points' => $points] + $paint));
        }

        return match ($e['type']) {
            'ellipse', 'circle' => self::tag('ellipse', ['cx' => $x + $w / 2, 'cy' => $y + $h / 2, 'rx' => ($w - $sw) / 2, 'ry' => ($h - $sw) / 2] + $paint),
            'line', 'divider' => self::tag('line', ['x1' => $x, 'x2' => $x + $w, 'y1' => $y + $h / 2,
                'y2' => $y + $h / 2, 'stroke' => $e['strokeColor'] ?? $fill, 'stroke-width' => $sw ?: 1]),
            default => self::tag('rect', ['x' => $x + $sw / 2, 'y' => $y + $sw / 2,
                'width' => $w - $sw, 'height' => $h - $sw,
                'rx' => max(0, ($e['radius'] ?? $e['borderRadius'] ?? (in_array($e['type'], ['badge', 'pill'], true) ? $h / 2 : 0)) - $sw / 2)] + $paint),
        };
    }

    private function image(array $e, array $box, string $uri, int $index): string
    {
        $x = $e['cropX'] ?? 0;
        $y = $e['cropY'] ?? 0;
        $w = max(0.05, min(1 - $x, $e['cropW'] ?? 1));
        $h = max(0.05, min(1 - $y, $e['cropH'] ?? 1));
        if ($x == 0 && $y == 0 && $w == 1 && $h == 1) {
            return self::tag('image', $box + ['href' => $uri, 'preserveAspectRatio' => 'xMidYMid slice']);
        }
        $width = round($box['width'] / $w, 2);
        $height = round($box['height'] / $h, 2);

        return "<defs><clipPath id=\"crop-$index\">".self::tag('rect', $box).'</clipPath></defs>'
            .self::tag('g', ['clip-path' => "url(#crop-$index)"], self::tag('image', [
                'x' => round($box['x'] - $x * $width, 2), 'y' => round($box['y'] - $y * $height, 2),
                'width' => $width, 'height' => $height, 'href' => $uri, 'preserveAspectRatio' => 'none',
            ]));
    }

    private function pattern(array $page): string
    {
        $kind = $page['pattern'] ?? 'none';
        $s = $page['patternScale'] ?? 36;
        $color = $page['patternColor'] ?? '#1e293b';
        $opacity = $page['patternOpacity'] ?? 0.12;
        $width = $kind === 'blueprint' ? $s * 4 : $s;
        $height = $kind === 'waves' ? round($s * 0.6) : $width;
        $paint = ['fill' => 'none', 'stroke' => $color, 'stroke-opacity' => $opacity];
        $path = static fn ($d, $stroke = 1, $attributes = []) => self::tag('path', ['d' => $d, 'stroke-width' => $stroke] + $attributes + $paint);
        $mid = $height / 2;
        $inner = match ($kind) {
            'dots' => self::tag('circle', ['cx' => $s / 2, 'cy' => $s / 2, 'r' => max(1.2, round($s * 0.075, 2)), 'fill' => $color, 'fill-opacity' => $opacity]),
            'grid' => $path("M $s 0 L 0 0 0 $s"),
            'diagonal' => $path("M 0 0 V $s", 1.2),
            'crosshatch' => $path("M 0 0 L $s $s M $s 0 L 0 $s"),
            'waves' => $path("M 0 $mid Q ".round($s / 4, 2).' '.round($mid - round($height * 0.28, 2), 2).' '.round($s / 2, 2)." $mid T $s $mid", 1.2),
            'blueprint' => $path(implode(' ', array_map(static fn ($i) => "M $i 0 V $width M 0 $i H $width", [$s, 2 * $s, 3 * $s])),
                0.75, ['stroke-opacity' => round($opacity * 0.55, 3)]).$path("M $width 0 L 0 0 0 $width", 1.4),
            default => '',
        };
        if ($inner === '') {
            return '';
        }
        $attributes = ['id' => 'background-pattern', 'width' => $width, 'height' => $height, 'patternUnits' => 'userSpaceOnUse'];
        if ($kind === 'diagonal') {
            $attributes['patternTransform'] = 'rotate(45)';
        }

        return '<defs>'.self::tag('pattern', $attributes, $inner).'</defs>'
            .'<rect width="100%" height="100%" fill="url(#background-pattern)"/>';
    }

    private static function tag(string $name, array $attributes, ?string $content = null): string
    {
        $markup = '<'.$name;
        foreach ($attributes as $key => $value) {
            $markup .= ' '.$key.'="'.self::escape((string) $value).'"';
        }

        return $content === null ? $markup.'/>' : $markup.'>'.$content.'</'.$name.'>';
    }

    private static function escape(string $value): string
    {
        return htmlspecialchars($value, ENT_XML1 | ENT_QUOTES | ENT_SUBSTITUTE | ENT_DISALLOWED, 'UTF-8');
    }
}
