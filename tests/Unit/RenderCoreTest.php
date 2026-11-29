<?php

use App\Services\Render\RenderException;
use App\Services\Render\RenderedSvg;
use App\Services\Render\RsvgPngRasterizer;
use App\Services\Render\StorageAssetResolver;
use App\Services\Render\SvgRenderer;

test('render parity fixture produces deterministic SVG and a real scaled PNG', function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/render-parity.json'), true, flags: JSON_THROW_ON_ERROR);
    $renderer = app(SvgRenderer::class);
    $svg = $renderer->render($fixture['document']);
    expect($renderer->render($fixture['document'])->svg)->toBe($svg->svg)
        ->and($svg->svg)->toContain('viewBox="'.$fixture['expected']['viewBox'].'"');
    expect((new DOMDocument)->loadXML($svg->svg))->toBeTrue();
    foreach ($fixture['expected']['includes'] as $marker) {
        expect($svg->svg)->toContain($marker);
    }
    foreach ($fixture['expected']['excludes'] as $marker) {
        expect($svg->svg)->not->toContain($marker);
    }
    expect($renderer->render($fixture['document'], 1)->svg)->toContain('Second page');
    expect(fn () => $renderer->render($fixture['document'], 2))->toThrow(RenderException::class);

    $rasterizer = new RsvgPngRasterizer;
    $png = $rasterizer->rasterize($svg, 2);
    expect(substr($png, 0, 8))->toBe("\x89PNG\r\n\x1a\n")
        ->and(array_slice(getimagesizefromstring($png), 0, 2))->toBe($fixture['expected']['scaled'])
        ->and($rasterizer->rasterize($svg, 2))->toBe($png);
    expect(RsvgPngRasterizer::dimensions(new RenderedSvg('', 3000, 1500), 3))->toBe([4096, 2048]);
    expect(fn () => $rasterizer->rasterize(new RenderedSvg('malformed svg', 320, 200)))->toThrow(RenderException::class);
});

test('image resolution accepts passive inline images and blocks unsafe sources', function () {
    $resolver = app(StorageAssetResolver::class);
    $data = static fn ($markup) => 'data:image/svg+xml;base64,'.base64_encode($markup);
    $passive = $data('<svg xmlns="http://www.w3.org/2000/svg"><rect width="20" height="20" fill="#abc"/></svg>');
    expect($resolver->resolve(['src' => $passive]))->toBe($passive)
        ->and($resolver->resolve(['src' => 'https://example.test/a.png']))->toBeNull()
        ->and($resolver->resolve(['src' => '/images/missing']))->toBeNull()
        ->and($resolver->resolve(['src' => 'data:image/png;base64,YQ==']))->toBeNull()
        ->and($resolver->resolve(['src' => $data('<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.test/a"/></svg>')]))->toBeNull()
        ->and($resolver->resolve(['src' => $data('<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(other)"/></svg>')]))->toBeNull();
});

test('SVG renders image cropping, reflected elements and exported pattern styles', function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/render-parity.json'), true, flags: JSON_THROW_ON_ERROR);
    $document = $fixture['document'];
    $page = &$document['pages'][0];
    $page['elements'][] = [
        'type' => 'image', 'x' => 10, 'y' => 30, 'w' => 90, 'h' => 80, 'fill' => '#ffffff', 'rotation' => 4,
        'opacity' => 0.7, 'flipX' => true, 'cropX' => 0.2, 'cropW' => 0.5,
        'src' => 'data:image/svg+xml;base64,'.base64_encode('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>'),
    ];
    $page['elements'][] = array_replace($page['elements'][0], ['type' => 'image', 'src' => 'https://example.test/a']);
    $renderer = app(SvgRenderer::class);
    foreach (['grid', 'blueprint', 'diagonal', 'crosshatch', 'waves'] as $kind) {
        $page['pattern'] = $kind;
        expect($renderer->render($document)->svg)->toContain('<pattern', '<clipPath', 'scale(-1 1)', 'preserveAspectRatio="none"')
            ->not->toContain('https://example.test/a');
    }
});

test('raster encoding uses quality, white JPEG mattes and WebP alpha', function () {
    $image = imagecreatetruecolor(64, 64);
    imagealphablending($image, false);
    imagesavealpha($image, true);
    imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));
    for ($x = 16; $x < 64; $x++) {
        for ($y = 16; $y < 64; $y++) {
            imagesetpixel($image, $x, $y, imagecolorallocate($image, $x * 4, $y * 4, ($x * $y) % 255));
        }
    }
    ob_start();
    imagepng($image);
    $png = ob_get_clean();

    foreach (['jpeg', 'webp'] as $format) {
        $low = App\Services\Render\RasterEncoding::convert($png, $format, 1);
        $high = App\Services\Render\RasterEncoding::convert($png, $format, 100);
        expect(strlen($high))->toBeGreaterThan(strlen($low));
        $decoded = imagecreatefromstring($high);
        $pixel = imagecolorsforindex($decoded, imagecolorat($decoded, 0, 0));
        expect($pixel)->toMatchArray($format === 'jpeg'
            ? ['red' => 255, 'green' => 255, 'blue' => 255, 'alpha' => 0]
            : ['alpha' => 127]);
    }

    expect(fn () => App\Services\Render\RasterEncoding::convert('invalid PNG', 'jpeg', 90))
        ->toThrow(App\Services\Render\RenderException::class, 'The PNG could not be decoded.');
});
