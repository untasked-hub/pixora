<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function studioDocument(): array
{
    return ['name' => 'Original design', 'width' => 1080, 'height' => 1080, 'pages' => [
        ['id' => (string) Str::uuid(), 'bg' => '#ffffff', 'elements' => []],
    ]];
}

test('designs are private to the browser session and revision checked', function () {
    $doc = studioDocument();
    $this->getJson('/studio-api/designs')->assertOk()->assertExactJson([]);
    $created = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated();
    $id = $created->json('id');
    $this->getJson('/studio-api/designs')->assertOk()->assertJsonCount(1)->assertJsonPath('0.name', 'Original design');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document.name', 'Original design')->assertJsonPath('revision', 1);
    $doc['name'] = 'Edited design';
    $this->putJson('/studio-api/designs/'.$id, ['revision' => 1, 'document' => $doc])->assertOk()->assertJsonPath('revision', 2);
    $this->putJson('/studio-api/designs/'.$id, ['revision' => 1, 'document' => $doc])->assertStatus(409);
    $this->withSession(['studio_owner' => 'different-browser']);
    $this->getJson('/studio-api/designs')->assertExactJson([]);
    $this->getJson('/studio-api/designs/'.$id)->assertNotFound();
    $this->putJson('/studio-api/designs/'.$id, ['revision' => 2, 'document' => $doc])->assertNotFound();
    $this->deleteJson('/studio-api/designs/'.$id)->assertNotFound();
});

test('design deletion works and invalid documents are rejected', function () {
    $doc = studioDocument();
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->json('id');
    $this->deleteJson('/studio-api/designs/'.$id)->assertNoContent();
    $this->getJson('/studio-api/designs/'.$id)->assertNotFound();
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => ['name' => 'Broken']])->assertUnprocessable();
    $doc['pages'][0]['bg'] = 'url(javascript:alert(1))';
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertUnprocessable();
});

test('element-specific fields are required and empty text survives reopening', function () {
    $doc = studioDocument();
    $element = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 10, 'y' => 20,
        'w' => 400, 'h' => 60, 'rotation' => 0, 'fill' => '#29263d', 'opacity' => 1,
        'text' => '', 'size' => 32, 'font' => 'Arial', 'weight' => 400, 'align' => 'left'];
    foreach (['text', 'size', 'font', 'weight', 'align'] as $field) {
        $incomplete = $element;
        unset($incomplete[$field]);
        $doc['pages'][0]['elements'] = [$incomplete];
        $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
            ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.'.$field);
    }
    $doc['pages'][0]['elements'] = [$element];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document.pages.0.elements.0.text', '');
    $doc['pages'][0]['elements'][0]['type'] = 'image';
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.fileId');
});

test('malformed collections and duplicate page identifiers are rejected', function () {
    foreach ([['pages' => 'not-an-array'], ['pages' => [['elements' => 'not-an-array']]], ['pages' => ['invalid-page']]] as $malformed) {
        $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $malformed])->assertUnprocessable();
    }
    $doc = studioDocument();
    $doc['pages'][] = $doc['pages'][0];
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertUnprocessable();
});

test('a resume key restores designs in another browser session', function () {
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => studioDocument()])->assertCreated()->json('id');
    $key = $this->getJson('/studio-api/resume-key')->assertOk()->json('key');
    expect($key)->toMatch('/^[A-Za-z0-9]{64}$/');
    $this->flushSession();
    $this->withSession(['studio_owner' => Str::random(64)]);
    $this->getJson('/studio-api/designs')->assertExactJson([]);
    $this->postJson('/studio-api/resume', ['key' => 'short'])->assertUnprocessable();
    $this->postJson('/studio-api/resume', ['key' => $key])->assertOk()->assertJsonPath('designs', 1);
    $this->getJson('/studio-api/designs')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $id);
    $this->getJson('/studio-api/designs/'.$id)->assertOk();
});

test('a share link lets anyone remix a design and can be revoked', function () {
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => studioDocument()])->json('id');
    $token = $this->postJson('/studio-api/designs/'.$id.'/share')->assertOk()->json('token');
    expect($token)->toMatch('/^[A-Za-z0-9]{40}$/');
    $this->postJson('/studio-api/designs/'.$id.'/share')->assertOk()->assertJsonPath('token', $token);
    $this->withSession(['studio_owner' => 'visitor-browser']);
    $this->getJson('/studio-api/shared/'.$token)->assertOk()->assertJsonPath('document.name', 'Original design');
    $this->postJson('/studio-api/designs/'.$id.'/share')->assertNotFound();
    $this->deleteJson('/studio-api/designs/'.$id.'/share')->assertNotFound();
    $this->getJson('/studio-api/designs/'.$id)->assertNotFound();
    $this->getJson('/studio-api/shared/'.Str::random(40))->assertNotFound();
    $this->flushSession();
    DB::table('designs')->where('id', $id)->update(['share_token' => null]);
    $this->getJson('/studio-api/shared/'.$token)->assertNotFound();
});

test('the owner can revoke a share link', function () {
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => studioDocument()])->json('id');
    $token = $this->postJson('/studio-api/designs/'.$id.'/share')->json('token');
    $this->deleteJson('/studio-api/designs/'.$id.'/share')->assertNoContent();
    $this->getJson('/studio-api/shared/'.$token)->assertNotFound();
});

test('browser storage has a bounded design quota', function () {
    $this->withSession(['studio_owner' => 'quota-browser']);
    $rows = [];
    for ($i = 0; $i < 30; $i++) {
        $rows[] = ['id' => (string) Str::uuid(), 'owner' => hash('sha256', 'quota-browser'), 'name' => 'Saved', 'document' => json_encode(studioDocument()), 'revision' => 1, 'created_at' => now(), 'updated_at' => now()];
    }
    DB::table('designs')->insert($rows);
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => studioDocument()])->assertUnprocessable();
});

test('curated fonts, letterSpacing and lineHeight persist and invalid spacing is rejected', function () {
    $doc = studioDocument();
    $doc['pages'][0]['elements'] = [[
        'id' => (string) Str::uuid(), 'type' => 'text', 'x' => 10, 'y' => 20,
        'w' => 400, 'h' => 80, 'rotation' => 0, 'fill' => '#7461bf', 'opacity' => 0.85,
        'text' => "Line one\nLine two", 'size' => 36, 'font' => 'Playfair Display',
        'weight' => 700, 'align' => 'center', 'letterSpacing' => 2.5, 'lineHeight' => 1.4,
    ]];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()
        ->assertJsonPath('document.pages.0.elements.0.font', 'Playfair Display')
        ->assertJsonPath('document.pages.0.elements.0.letterSpacing', 2.5)
        ->assertJsonPath('document.pages.0.elements.0.lineHeight', 1.4);

    $doc['pages'][0]['elements'][0]['letterSpacing'] = 500;
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.letterSpacing');
});

test('drop shadows and textTransform persist and invalid shadow fields are rejected', function () {
    $doc = studioDocument();
    $doc['pages'][0]['elements'] = [
        [
            'id' => (string) Str::uuid(), 'type' => 'rect', 'x' => 40, 'y' => 40,
            'w' => 200, 'h' => 120, 'rotation' => 0, 'fill' => '#7461bf', 'opacity' => 1,
            'shadow' => true, 'shadowBlur' => 16, 'shadowOffsetX' => 4, 'shadowOffsetY' => 8, 'shadowColor' => '#0f172a',
        ],
        [
            'id' => (string) Str::uuid(), 'type' => 'text', 'x' => 40, 'y' => 200,
            'w' => 300, 'h' => 60, 'rotation' => 0, 'fill' => '#29263d', 'opacity' => 1,
            'text' => 'hello world', 'size' => 32, 'font' => 'Inter', 'weight' => 700, 'align' => 'center',
            'textTransform' => 'uppercase',
        ],
    ];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()
        ->assertJsonPath('document.pages.0.elements.0.shadow', true)
        ->assertJsonPath('document.pages.0.elements.0.shadowBlur', 16)
        ->assertJsonPath('document.pages.0.elements.1.textTransform', 'uppercase');

    $doc['pages'][0]['elements'][0]['shadowBlur'] = 500;
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.shadowBlur');
});

test('last-size returns the newest design size privately and ignores invalid sizes', function () {
    $this->getJson('/studio-api/last-size')->assertOk()->assertExactJson(['width' => null, 'height' => null]);
    $doc = studioDocument();
    $doc['width'] = 1600;
    $doc['height'] = 900;
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated();
    $this->getJson('/studio-api/last-size')->assertOk()->assertExactJson(['width' => 1600, 'height' => 900]);
    $this->withSession(['studio_owner' => 'another-browser']);
    $this->getJson('/studio-api/last-size')->assertExactJson(['width' => null, 'height' => null]);
});

test('last-size ignores invalid stored documents for the current owner', function () {
    $this->withSession(['studio_owner' => 'size-browser']);
    DB::table('designs')->insert(['id' => (string) Str::uuid(), 'owner' => hash('sha256', 'size-browser'), 'name' => 'Odd', 'document' => json_encode(['width' => 20, 'height' => 900]), 'revision' => 1, 'created_at' => now(), 'updated_at' => now()]);
    $this->getJson('/studio-api/last-size')->assertExactJson(['width' => null, 'height' => null]);
});

test('shrink-to-fit flag is stored on text elements and must be a boolean', function () {
    $doc = studioDocument();
    $element = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 10, 'y' => 20,
        'w' => 400, 'h' => 60, 'rotation' => 0, 'fill' => '#29263d', 'opacity' => 1,
        'text' => 'Headline', 'size' => 64, 'font' => 'Arial', 'weight' => 700, 'align' => 'left',
        'fitText' => true];
    $doc['pages'][0]['elements'] = [$element];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document.pages.0.elements.0.fitText', true);
    $doc['pages'][0]['elements'][0]['fitText'] = 'yes';
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.fitText');
});

test('shape outlines persist and invalid outline fields are rejected', function () {
    $doc = studioDocument();
    $doc['pages'][0]['elements'] = [[
        'id' => (string) Str::uuid(), 'type' => 'rect', 'x' => 40, 'y' => 40,
        'w' => 200, 'h' => 120, 'rotation' => 0, 'fill' => '#ffffff', 'opacity' => 1,
        'strokeWidth' => 6, 'strokeColor' => '#7461bf',
    ]];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()
        ->assertJsonPath('document.pages.0.elements.0.strokeWidth', 6)
        ->assertJsonPath('document.pages.0.elements.0.strokeColor', '#7461bf');

    $doc['pages'][0]['elements'][0]['strokeWidth'] = 400;
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.strokeWidth');
    $doc['pages'][0]['elements'][0]['strokeWidth'] = 6;
    $doc['pages'][0]['elements'][0]['strokeColor'] = 'red';
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.strokeColor');
});

test('flip flags persist on elements and must be booleans', function () {
    $doc = studioDocument();
    $doc['pages'][0]['elements'] = [[
        'id' => (string) Str::uuid(), 'type' => 'rect', 'x' => 40, 'y' => 40,
        'w' => 200, 'h' => 120, 'rotation' => 0, 'fill' => '#ffffff', 'opacity' => 1,
        'flipX' => true, 'flipY' => false,
    ]];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()
        ->assertJsonPath('document.pages.0.elements.0.flipX', true)
        ->assertJsonPath('document.pages.0.elements.0.flipY', false);

    $doc['pages'][0]['elements'][0]['flipX'] = 'yes';
    $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.elements.0.flipX');
});

test('design index returns canvas width and height for saved designs', function () {
    $doc = studioDocument();
    $doc['name'] = 'Portrait Post';
    $doc['width'] = 1080;
    $doc['height'] = 1350;
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])->assertCreated()->json('id');

    $this->getJson('/studio-api/designs')->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.id', $id)
        ->assertJsonPath('0.name', 'Portrait Post')
        ->assertJsonPath('0.width', 1080)
        ->assertJsonPath('0.height', 1350);
});

test('pattern export flags validate on create and update', function () {
    $doc = studioDocument();
    $doc['pages'][0]['pattern'] = 'grid';
    foreach ([true, false, null] as $flag) {
        unset($doc['pages'][0]['patternExport']);
        if ($flag !== null) {
            $doc['pages'][0]['patternExport'] = $flag;
        }
        $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
            ->assertCreated()->json('id');

        $updated = $doc;
        if ($flag === null) {
            $updated['pages'][0]['patternExport'] = true;
        } elseif ($flag) {
            $updated['pages'][0]['patternExport'] = false;
        } else {
            unset($updated['pages'][0]['patternExport']);
        }
        $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document', \App\Services\DocumentVersionService::normalize($doc));
        $this->putJson('/studio-api/designs/'.$id, ['revision' => 1, 'document' => $updated])->assertOk();
        $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document', \App\Services\DocumentVersionService::normalize($updated));

        foreach (['yes', 123] as $invalid) {
            $updated['pages'][0]['patternExport'] = $invalid;
            $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $updated])
                ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.patternExport');
            $this->putJson('/studio-api/designs/'.$id, ['revision' => 2, 'document' => $updated])
                ->assertUnprocessable()->assertJsonValidationErrors('document.pages.0.patternExport');
        }
    }
});

test('built-in starting points save and reopen with the full document', function (array $fixture) {
    $doc = $fixture['document'];
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc])
        ->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document', \App\Services\DocumentVersionService::normalize($doc));
})->with(function () {
    $fixtures = json_decode(file_get_contents(__DIR__.'/../Fixtures/template-documents.json'), true, flags: JSON_THROW_ON_ERROR);
    foreach ($fixtures as $fixture) {
        yield $fixture['id'] => [$fixture];
    }
});

test('the shared design validation contract matches browser import', function (array $doc, array $case) {
    foreach ($case['changes'] as $path => $value) {
        data_set($doc, $path, $value);
    }

    $response = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $doc]);
    if (isset($case['error'])) {
        $response->assertUnprocessable()->assertJsonValidationErrors('document.'.$case['error']);
    } else {
        $id = $response->assertCreated()->json('id');
        $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document', \App\Services\DocumentVersionService::normalize($doc));
    }
})->with(function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/design-validation.json'), true, flags: JSON_THROW_ON_ERROR);
    foreach ($fixture['cases'] as $case) {
        yield $case['name'] => [$fixture['document'], $case];
    }
});

test('legacy documents upgrade to the shared canonical document', function (array $fixture) {
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => $fixture['legacy']])
        ->assertCreated()->json('id');
    $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath('document', $fixture['canonical']);
})->with(function () {
    $fixtures = json_decode(file_get_contents(__DIR__.'/../Fixtures/document-v1-to-v2.json'), true, flags: JSON_THROW_ON_ERROR);
    foreach ($fixtures as $fixture) {
        yield $fixture['name'] => [$fixture];
    }
});
