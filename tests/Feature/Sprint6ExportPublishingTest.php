<?php

use App\Models\DesignShareLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

function publishingDocument(): array
{
    return [
        'name' => 'Private launch & review', 'width' => 120, 'height' => 100,
        'pages' => [
            ['id' => (string) Str::uuid(), 'bg' => '#ed2244', 'elements' => []],
            ['id' => (string) Str::uuid(), 'bg' => '#3366ee', 'elements' => []],
        ],
    ];
}

test('render jobs support publishing formats, scale and transparency', function (?string $format, string $type, string $extension, string $magic) {
    Storage::fake('local');
    $owner = User::create(['name' => 'Render owner', 'email' => 'publishing@example.test', 'password' => 'test-password']);
    $headers = ['Authorization' => 'Bearer '.$owner->createToken('Test render', ['designs:read', 'designs:write'])->plainTextToken];
    $id = $this->postJson('/api/v1/designs', ['title' => publishingDocument()['name'], 'document' => publishingDocument()], $headers)
        ->assertCreated()->json('data.id');
    $url = "/api/v1/designs/$id/renders";
    $options = ['scale' => 3, 'transparent' => true, 'quality' => 72];
    if ($format !== null) {
        $options['format'] = $format;
    }
    $job = $this->postJson($url, $options, $headers)->assertAccepted()->assertJsonPath('data.format', $format ?? 'png');
    $status = $this->getJson($job->headers->get('Location'), $headers)->assertOk()->assertJsonPath('data.status', 'succeeded')
        ->assertJsonPath('data.content_type', $type)->assertJsonPath('data.width', $format === 'svg' ? 120 : 360)
        ->assertJsonPath('data.height', $format === 'svg' ? 100 : 300);
    $artifact = $this->get($status->json('data.download_url'), $headers)->assertOk()->assertHeader('Content-Type', $type)
        ->assertHeader('Content-Disposition', "inline; filename=\"design-$id-rev1-p0.$extension\"");
    $bytes = $artifact->getContent();
    expect($bytes)->toStartWith($magic);
    if ($format === 'pdf') {
        expect($bytes)->toContain('/Count 2 /Kids', '/MediaBox [0 0 90 75]', '/Width 360 /Height 300', "%%EOF\n");
        preg_match('/startxref\n(\d+)/', $bytes, $xref);
        expect(substr($bytes, (int) $xref[1], 4))->toBe('xref');
        $single = $this->postJson($url, ['format' => 'pdf', 'page_index' => 1], $headers)->assertAccepted();
        $result = $this->getJson($single->headers->get('Location'), $headers)->assertOk()->assertJsonPath('data.page_index', 1);
        expect($this->get($result->json('data.download_url'), $headers)->assertOk()->getContent())->toContain('/Count 1 /Kids');
    } elseif ($format === 'svg') {
        expect($bytes)->not->toContain('#ed2244');
    } else {
        if ($format === 'webp') {
            expect(substr($bytes, 8, 4))->toBe('WEBP');
        }
        $pixel = imagecolorsforindex($image = imagecreatefromstring($bytes), imagecolorat($image, 0, 0));
        expect($pixel['alpha'])->toBe($format === 'jpeg' ? 0 : 127);
    }
})->with([
    'default PNG' => [null, 'image/png', 'png', "\x89PNG\r\n\x1a\n"],
    'SVG' => ['svg', 'image/svg+xml', 'svg', '<svg'],
    'JPEG' => ['jpeg', 'image/jpeg', 'jpg', "\xff\xd8\xff"],
    'WebP' => ['webp', 'image/webp', 'webp', 'RIFF'],
    'PDF' => ['pdf', 'application/pdf', 'pdf', '%PDF-1.4'],
]);

test('render options are validated before queueing', function () {
    $owner = User::create(['name' => 'Render owner', 'email' => 'publishing@example.test', 'password' => 'test-password']);
    $headers = ['Authorization' => 'Bearer '.$owner->createToken('Invalid render', ['designs:read', 'designs:write'])->plainTextToken];
    $id = $this->postJson('/api/v1/designs', ['title' => publishingDocument()['name'], 'document' => publishingDocument()], $headers)
        ->assertCreated()->json('data.id');
    foreach (['format' => 'gif', 'scale' => 4, 'quality' => 0, 'transparent' => 'maybe', 'page_index' => 2] as $option => $value) {
        $this->postJson("/api/v1/designs/$id/renders", [$option => $value], $headers)->assertUnprocessable()
            ->assertJsonPath('error.code', 'validation_failed')->assertJsonStructure(['error' => ['fields' => [$option]]]);
    }
    $this->assertDatabaseCount('render_jobs', 0);
});

test('active links expose escaped social metadata, cacheable previews and the embed shell', function () {
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => publishingDocument()])->assertCreated()->json('id');
    $token = $this->postJson("/studio-api/designs/$id/share-links", ['role' => 'view'])->assertCreated()->json('share_link.token');
    $path = "/share/$token";
    $this->get($path)->assertOk()
        ->assertSee('<meta property="og:title" content="Private launch &amp; review">', false)
        ->assertSee('<meta name="twitter:card" content="summary_large_image">', false)
        ->assertSee('<meta property="og:image" content="'.url($path.'/preview.png').'">', false);
    $svg = $this->get($path.'/preview.svg')->assertOk()->assertHeader('Content-Type', 'image/svg+xml')
        ->assertHeaderMissing('Set-Cookie');
    expect($svg->getContent())->toContain('<svg', '#ed2244')->not->toContain('#3366ee');
    expect($svg->headers->get('Cache-Control'))->toContain('public', 'max-age=300');
    $this->get($path.'/preview.svg', ['If-None-Match' => $svg->headers->get('ETag')])->assertNotModified();
    $png = $this->get($path.'/preview.png')->assertOk()->assertHeader('Content-Type', 'image/png');
    expect($png->getContent())->toStartWith("\x89PNG\r\n\x1a\n");
    $this->get("/embed/$token")->assertOk()->assertHeaderMissing('X-Frame-Options')
        ->assertInertia(fn (AssertableInertia $page) => $page->component('EmbedDesignView')->where('token', $token)->where('document.name', 'Private launch & review'));
});

test('inactive links never expose private social metadata or previews', function (string $state, int $status) {
    $id = $this->postJson('/studio-api/designs', ['revision' => 0, 'document' => publishingDocument()])->assertCreated()->json('id');
    $token = $this->postJson("/studio-api/designs/$id/share-links", ['role' => 'view'])->assertCreated()->json('share_link.token');
    if ($state === 'missing') {
        $token = Str::random(64);
    } else {
        DesignShareLink::where('token', $token)->update([($state === 'revoked' ? 'revoked_at' : 'expires_at') => now()->subMinute()]);
    }
    $this->get("/share/$token")->assertOk()->assertSee('<meta property="og:title" content="Pixora">', false)
        ->assertDontSee('Private launch')->assertDontSee('property="og:image"', false);
    foreach (['svg', 'png'] as $format) {
        $this->get("/share/$token/preview.$format")->assertStatus($status);
    }
    $this->get("/embed/$token")->assertOk()->assertHeaderMissing('X-Frame-Options')->assertDontSee('Private launch')
        ->assertInertia(fn (AssertableInertia $page) => $page->component('EmbedDesignView')->where('document', null));
    $this->getJson("/studio-api/shared/$token")->assertStatus($status);
})->with([['revoked', 410], ['expired', 410], ['missing', 404]]);
