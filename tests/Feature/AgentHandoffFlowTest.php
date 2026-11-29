<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

test('an agent hands the rendered draft to the Studio owner and reads back the human edit', function () {
    $fixture = json_decode(file_get_contents(__DIR__.'/../Fixtures/s3_3_handoff_sequence.json'), true, flags: JSON_THROW_ON_ERROR);
    Storage::fake('local');
    $owner = User::create(['name' => 'Draft owner', 'email' => 'handoff@example.test', 'password' => 'test-password']);
    $this->actingAs($owner, 'web');
    $createdToken = $this->postJson('/studio-api/tokens', ['name' => 'Handoff agent'])->assertCreated();
    $headers = ['Authorization' => 'Bearer '.$createdToken->json('token')];
    Auth::forgetGuards();

    $this->getJson('/api/v1/templates', $headers)->assertOk()->assertJsonFragment([
        'id' => $fixture['create']['template_id'], 'category' => $fixture['templates']['category'],
    ]);
    $created = $this->postJson('/api/v1/designs', $fixture['create'], $headers)->assertCreated()
        ->assertJsonPath('data.document.width', $fixture['create']['width'])
        ->assertJsonPath('data.document.height', $fixture['create']['height']);
    $id = $created->json('data.id');
    $designUrl = '/api/v1/designs/'.$id;
    $studioUrl = $fixture['handoff']['studio_path'].$id;
    $canonical = rtrim(config('app.url'), '/').$studioUrl;
    $created->assertJsonPath('data.studio_url', $canonical);
    $this->getJson('/api/v1/designs', $headers)->assertOk()->assertJsonPath('data.0.studio_url', $canonical);
    $document = $created->json('data.document');
    $pageIndex = $fixture['target']['page_index'];
    $elementIndex = $fixture['target']['element_index'];
    $page = $document['pages'][$pageIndex];

    $this->patchJson($designUrl, ['document' => ['pages' => []]], $headers)->assertUnprocessable();
    $document['pages'][$pageIndex]['bg'] = '#ffffff';
    $patched = $this->patchJson($designUrl, $fixture['patch'] + ['document' => $document], $headers)
        ->assertOk()->assertJsonPath('data.title', $fixture['patch']['title'])
        ->assertJsonPath("data.document.pages.$pageIndex.bg", '#ffffff');
    $textPath = "document.pages.$pageIndex.elements.$elementIndex.text";
    $changed = $this->postJson($designUrl.'/commands', $fixture['command'] + [
        'page_id' => $page['id'], 'element_id' => $page['elements'][$elementIndex]['id'],
    ], $headers + ['If-Match' => $patched->headers->get('ETag')])
        ->assertOk()->assertJsonPath('data.'.$textPath, $fixture['command']['text']);

    $this->getJson($designUrl.'/lint?page_index='.$fixture['lint']['page_index'], $headers)->assertOk()
        ->assertJsonPath('data.revision', $changed->json('data.revision'))
        ->assertJsonPath('data.summary.errors', $fixture['lint']['errors']);
    $render = $this->postJson($designUrl.'/renders', $fixture['render'], $headers)->assertAccepted();
    $status = $this->getJson($render->headers->get('Location'), $headers)->assertOk()
        ->assertJsonPath('data.status', 'succeeded')->assertJsonPath('data.design_revision', $changed->json('data.revision'));
    $artifact = $this->get($status->json('data.download_url'), $headers)->assertOk()->assertHeader('Content-Type', 'image/png');
    expect(substr($artifact->getContent(), 0, 8))->toBe("\x89PNG\r\n\x1a\n");

    $share = $this->postJson($designUrl.'/share-links', $fixture['share'], $headers)->assertCreated()
        ->assertJsonPath('share_link.role', $fixture['share']['role']);
    expect(parse_url($share->json('url'), PHP_URL_PATH))->toStartWith($fixture['handoff']['share_path']);
    $this->getJson($designUrl, $headers)->assertOk()->assertJsonPath('data.studio_url', $canonical)->assertJsonStructure(['data' => ['updated_at']]);

    Auth::forgetGuards();
    Auth::shouldUse('web');
    $this->getJson('/studio-api/designs/'.$id)->assertNotFound();
    $this->actingAs($owner, 'web')->get($studioUrl)->assertOk();
    $draft = $this->getJson('/studio-api/designs/'.$id)->assertOk()->assertJsonPath($textPath, $fixture['command']['text'])->json();
    $draft['document']['name'] = $fixture['human']['title'];
    $this->putJson('/studio-api/designs/'.$id, $draft)->assertOk()->assertJsonPath('id', $id);
    Auth::forgetGuards();
    $this->getJson($designUrl, $headers)->assertOk()->assertJsonPath('data.id', $id)
        ->assertJsonPath('data.title', $fixture['human']['title'])
        ->assertJsonPath('data.revision', $draft['revision'] + 1)
        ->assertJsonPath('data.'.$textPath, $fixture['command']['text']);
});

test('the render API serves JPEG and PDF artifacts', function (string $format, string $mime, string $signature) {
    Storage::fake('local');
    $owner = User::create(['name' => 'Draft owner', 'email' => 'formats@example.test', 'password' => 'test-password']);
    $headers = ['Authorization' => 'Bearer '.$owner->createToken('Formats', ['designs:write', 'designs:read'])->plainTextToken];
    $draft = $this->postJson('/api/v1/designs', ['template_id' => 'make-room-for-wonder'], $headers)->assertCreated();
    $job = $this->postJson('/api/v1/designs/'.$draft->json('data.id').'/renders', ['format' => $format], $headers)->assertAccepted();
    $status = $this->getJson($job->headers->get('Location'), $headers)->assertOk()->assertJsonPath('data.status', 'succeeded');
    $artifact = $this->get($status->json('data.download_url'), $headers)->assertOk()->assertHeader('Content-Type', $mime);
    expect(str_starts_with($artifact->getContent(), $signature))->toBeTrue();
})->with([
    'JPEG' => ['jpeg', 'image/jpeg', "\xff\xd8\xff"],
    'PDF' => ['pdf', 'application/pdf', '%PDF-'],
]);
