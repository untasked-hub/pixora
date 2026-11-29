<?php

use App\Services\BrandKitApplier;

it('matches the shared brand application fixture and leaves the first page untouched', function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/brand-kit-parity.json'), true, flags: JSON_THROW_ON_ERROR);
    expect(BrandKitApplier::apply($fixture['document'], $fixture['kit'], $fixture['page_id']))->toBe($fixture['expected']);
});

it('handles light palettes and a font-only kit', function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/brand-kit-parity.json'), true, flags: JSON_THROW_ON_ERROR);
    $kit = $fixture['kit'];
    $kit['colors'] = [['name' => 'Light', 'hex' => '#ffffff']];
    $all = BrandKitApplier::apply($fixture['document'], $kit);
    expect($all['pages'][0]['elements'][0]['fill'])->toBe('#000000')
        ->and($all['pages'][1]['elements'][2]['fill'])->toBe('#ffffff');
    $kit['colors'] = [];
    $fonts = BrandKitApplier::apply($fixture['document'], $kit);
    expect($fonts['pages'][0]['bg'])->toBe('#eeeeee')
        ->and($fonts['pages'][0]['elements'][0]['fill'])->toBe('#334455')
        ->and($fonts['pages'][0]['elements'][0]['font'])->toBe('Lora');
});
