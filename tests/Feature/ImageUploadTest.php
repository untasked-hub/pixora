<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

it('uploads a PNG image and serves it back by fileId', function () {
    Storage::fake('local');
    config(['filesystems.disks.untasked.url' => null, 'filesystems.disks.untasked.token' => null]);

    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    $file = UploadedFile::fake()->createWithContent('logo.png', $png);

    $res = $this->post('/studio-api/images', ['image' => $file]);
    $res->assertCreated()
        ->assertJsonStructure(['fileId', 'url', 'width', 'height', 'mime'])
        ->assertJsonPath('width', 1)
        ->assertJsonPath('height', 1)
        ->assertJsonPath('mime', 'image/png');

    $fileId = $res->json('fileId');
    expect($fileId)->toMatch('/^[a-zA-Z0-9_-]{1,120}$/');

    $get = $this->get('/studio-api/images/'.$fileId);
    $get->assertOk()
        ->assertHeader('Content-Type', 'image/png');
    expect($get->getContent())->toBe($png);
});

it('rejects non-image uploads and returns 404 for unknown fileId', function () {
    Storage::fake('local');
    config(['filesystems.disks.untasked.url' => null, 'filesystems.disks.untasked.token' => null]);

    $bad = UploadedFile::fake()->createWithContent('evil.txt', 'not an image');
    $this->postJson('/studio-api/images', ['image' => $bad])->assertUnprocessable();

    $this->get('/studio-api/images/nonexistent_id_123')->assertNotFound();
});

it('saves a design containing a cropped image element and returns a preview in index', function () {
    $doc = [
        'name' => 'LinkedIn Logo Post',
        'width' => 1200,
        'height' => 627,
        'pages' => [[
            'id' => '11111111-1111-4111-8111-111111111111',
            'bg' => '#f5eee5',
            'elements' => [[
                'id' => '22222222-2222-4222-8222-222222222222',
                'type' => 'image',
                'x' => 100,
                'y' => 100,
                'w' => 200,
                'h' => 200,
                'rotation' => 0,
                'fill' => '#ffffff',
                'opacity' => 1,
                'fileId' => 'img_testlogo123_png',
                'cropX' => 0.1,
                'cropY' => 0.1,
                'cropW' => 0.8,
                'cropH' => 0.8,
            ]],
        ]],
    ];

    $this->postJson('/studio-api/designs', ['name' => $doc['name'], 'revision' => 0, 'document' => $doc])
        ->assertCreated();

    $list = $this->getJson('/studio-api/designs')->assertOk()->json();
    expect($list)->toHaveCount(1);
    expect($list[0]['preview']['bg'])->toBe('#f5eee5');
    expect($list[0]['preview']['elements'][0]['cropW'])->toBe(0.8);
});

function studioPng(): string
{
    return base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
}

test('the storage seam writes, reads, and deletes through the configured gateway', function () {
    config(['filesystems.disks.untasked.url' => 'https://objects.example.test/', 'filesystems.disks.untasked.token' => 'test-gateway-token']);
    $bytes = studioPng();
    \Illuminate\Support\Facades\Http::fake([
        'https://objects.example.test/objects/uploads/*' => function ($request) use ($bytes) {
            return \Illuminate\Support\Facades\Http::response(
                $request->method() === 'GET' ? $bytes : '',
                $request->method() === 'GET' ? 200 : 204,
            );
        },
    ]);
    $upload = $this->post('/studio-api/images', ['image' => UploadedFile::fake()->createWithContent('logo.png', $bytes)])->assertCreated();
    expect($this->get($upload->json('url'))->assertOk()->getContent())->toBe($bytes);
    expect(app(\App\Services\Storage\AssetStorage::class)->delete('uploads/'.$upload->json('fileId')))->toBeTrue();
    \Illuminate\Support\Facades\Http::assertSent(fn ($request) => $request->method() === 'PUT'
        && $request->url() === 'https://objects.example.test/objects/uploads/'.$upload->json('fileId')
        && $request->body() === $bytes);
    \Illuminate\Support\Facades\Http::assertSentCount(3);
});

test('private image references are granted by a share link and copied into a remix', function () {
    Storage::fake('local');
    config(['filesystems.disks.untasked.url' => null, 'filesystems.disks.untasked.token' => null]);
    $owner = \App\Models\User::create(['name' => 'Owner', 'email' => 'image-owner@example.test', 'password' => 'test-password']);
    $reader = \App\Models\User::create(['name' => 'Reader', 'email' => 'image-reader@example.test', 'password' => 'test-password']);
    $this->actingAs($owner);
    $upload = $this->post('/studio-api/images', ['image' => UploadedFile::fake()->createWithContent('logo.png', studioPng())])->assertCreated();
    $private = $this->post('/studio-api/images', ['image' => UploadedFile::fake()->createWithContent('other.png', studioPng())])->assertCreated();
    $fileId = $upload->json('fileId');
    $url = $upload->json('url');
    $this->get($url)->assertOk();
    $document = json_decode(file_get_contents(__DIR__.'/../Fixtures/document-v1-to-v2.json'), true, flags: JSON_THROW_ON_ERROR)[3]['legacy'];
    $document['pages'][0]['elements'][0]['fileId'] = $fileId;
    $payload = ['revision' => 0, 'document' => $document];
    $id = $this->postJson('/studio-api/designs', $payload)->assertCreated()->json('id');
    $shareUrl = '/studio-api/designs/'.$id.'/share';
    $share = $this->postJson($shareUrl)->assertOk()->json('token');

    $this->actingAs($reader)->get($url)->assertForbidden();
    $this->postJson('/studio-api/designs', $payload)->assertForbidden();
    $shared = $this->getJson('/studio-api/shared/'.$share)->assertOk();
    $this->get($shared->json('assets.'.$fileId))->assertOk();
    $this->get($private->json('url').'?share='.$share)->assertForbidden();
    $remix = $this->postJson('/studio-api/shared/'.$share.'/remix')->assertCreated();
    $this->assertDatabaseHas('design_asset_references', ['design_id' => $remix->json('id'), 'design_asset_id' => $fileId]);

    $this->actingAs($owner)->deleteJson($shareUrl)->assertNoContent();
    $this->actingAs($reader)->get($url)->assertOk();
    $this->get($private->json('url'))->assertForbidden();
    $this->deleteJson('/studio-api/designs/'.$remix->json('id'))->assertNoContent();
    $this->get($url.'?share='.$share)->assertForbidden();

    expect(app(\App\Services\Storage\AssetStorage::class)->delete('uploads/'.$private->json('fileId')))->toBeTrue();
    Storage::disk('local')->assertMissing('uploads/'.$private->json('fileId'));
});

test('the additive asset migration preserves existing image references and protects saved images', function () {
    Storage::fake('local');
    config(['filesystems.disks.untasked.url' => null, 'filesystems.disks.untasked.token' => null]);
    $owner = \App\Models\User::create(['name' => 'Legacy user', 'email' => 'legacy@example.test', 'password' => 'test-password']);
    $document = json_decode(file_get_contents(__DIR__.'/../Fixtures/document-v1-to-v2.json'), true, flags: JSON_THROW_ON_ERROR)[3]['legacy'];
    $id = $document['pages'][0]['elements'][0]['fileId'];
    Storage::disk('local')->put('uploads/'.$id, studioPng());
    Storage::disk('local')->put('uploads/unreferenced_legacy', studioPng());
    $migration = require database_path('migrations/2026_11_26_000008_create_design_assets.php');
    $migration->down();
    $design = \App\Models\Design::create([
        'id' => (string) \Illuminate\Support\Str::uuid(),
        'owner' => str_repeat('a', 64),
        'user_id' => $owner->id,
        'name' => $document['name'],
        'document' => $document,
        'revision' => 5,
    ]);
    $migration->up();

    $this->get('/studio-api/images/unreferenced_legacy')->assertOk();
    $this->get('/studio-api/images/'.$id)->assertForbidden();
    $this->actingAs($owner)->get('/studio-api/images/'.$id)->assertOk();
    $this->getJson('/studio-api/designs/'.$design->id)->assertOk()
        ->assertJsonPath('revision', 5)->assertJsonPath('document.version', 2);
    expect($design->refresh()->document)->toBe($document);
});
