<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

test('every built-in sticker persists its ID and editable properties', function () {
    $elements = array_map(fn ($iconId) => [
        'id' => (string) Str::uuid(), 'type' => 'sticker', 'iconId' => $iconId,
        'x' => 20, 'y' => 30, 'w' => 100, 'h' => 100, 'rotation' => 45,
        'opacity' => 0.8, 'fill' => '#7461bf',
    ], config('stickers'));
    $doc = ['name' => 'Sticker design', 'width' => 1080, 'height' => 1080,
        'pages' => [['id' => (string) Str::uuid(), 'bg' => '#ffffff', 'elements' => $elements]]];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $saved = $this->getJson('/studio-api/designs/'.$id)->assertOk();
    foreach (config('stickers') as $index => $iconId) {
        $saved->assertJsonPath('document.pages.0.elements.'.$index.'.iconId', $iconId)
            ->assertJsonPath('document.pages.0.elements.'.$index.'.rotation', 45);
    }
});

test('sticker validation rejects missing IDs, unknown IDs and raw SVG paths', function () {
    $element = ['id' => (string) Str::uuid(), 'type' => 'sticker', 'x' => 20, 'y' => 30,
        'w' => 100, 'h' => 100, 'rotation' => 0, 'opacity' => 1, 'fill' => '#7461bf'];
    $doc = ['name' => 'Sticker design', 'width' => 1080, 'height' => 1080,
        'pages' => [['id' => (string) Str::uuid(), 'bg' => '#ffffff', 'elements' => [$element]]]];
    foreach ([null, '', 'unknown', '<svg onload="alert(1)"/>'] as $iconId) {
        $doc['pages'][0]['elements'][0]['iconId'] = $iconId;
        $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertUnprocessable()
            ->assertJsonValidationErrors('document.pages.0.elements.0.iconId');
    }
    unset($doc['pages'][0]['elements'][0]['iconId']);
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertUnprocessable()
        ->assertJsonValidationErrors('document.pages.0.elements.0.iconId');
    $doc['pages'][0]['elements'][0]['iconId'] = 'heart';
    $doc['pages'][0]['elements'][0]['paths'] = ['M0 0'];
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertUnprocessable();
});
