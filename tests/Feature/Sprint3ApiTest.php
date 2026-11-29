<?php

use App\Jobs\ProcessRenderJob;
use App\Models\Design;
use App\Models\DesignAsset;
use App\Models\RenderJob;
use App\Models\User;
use App\Services\Render\StorageAssetResolver;
use App\Services\Storage\AssetStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function sprint3Token(array $scopes = ['designs:read', 'designs:write']): array
{
    $user = User::create(['name' => 'Render client', 'email' => Str::uuid().'@example.test', 'password' => 'test-password']);

    return ['Authorization' => 'Bearer '.$user->createToken('test', $scopes)->plainTextToken];
}

function sprint3Document(string $fixture = 'render-parity'): array
{
    return json_decode(file_get_contents(__DIR__.'/../Fixtures/'.$fixture.'.json'), true, flags: JSON_THROW_ON_ERROR)['document'];
}

test('lint fixes round trip through revision-guarded commands and remove the issues', function () {
    $token = sprint3Token();
    $document = sprint3Document('design-lint');
    $page = $document['pages'][0];
    // Use three independent issues so each command can be validated separately.
    $page['elements'] = [
        array_replace($page['elements'][3], ['x' => 30, 'y' => 30, 'fill' => '#aaaaaa']),
        array_replace($page['elements'][2], ['x' => 135, 'y' => 30, 'fill' => '#0f172a']),
        array_replace($page['elements'][6], ['x' => -10, 'y' => 100, 'w' => 50]),
    ];
    $document['pages'] = [$page];
    $created = $this->postJson('/api/v1/designs', ['title' => 'Lint fixes', 'document' => $document], $token)->assertCreated();
    $url = '/api/v1/designs/'.$created->json('data.id');
    $etag = $created->headers->get('ETag');
    $this->getJson($url.'/lint?page_index=1', $token)->assertUnprocessable();
    $issues = $this->getJson($url.'/lint?page_index=0', $token)->assertOk()->assertJsonPath('data.summary.total', 3)->json('data.issues');
    foreach ($issues as $issue) {
        $headers = $token + ['If-Match' => $etag, 'Idempotency-Key' => $issue['code']];
        $response = $this->postJson($url.'/commands', $issue['suggested_fix'], $headers)->assertOk();
        $this->postJson($url.'/commands', $issue['suggested_fix'], $headers)->assertOk()->assertHeader('Idempotency-Replayed', 'true');
        $etag = $response->headers->get('ETag');
    }
    $this->getJson($url.'/lint', $token)->assertOk()->assertJsonPath('data.revision', 4)->assertJsonPath('data.summary.total', 0);
    Auth::forgetGuards();
    $this->getJson($url.'/lint', sprint3Token())->assertForbidden();
});

test('a sync PNG render is accepted, lists metadata and serves cacheable PNG bytes privately', function () {
    Storage::fake('local');
    $token = sprint3Token();
    $id = $this->postJson('/api/v1/designs', ['title' => 'Render', 'document' => sprint3Document()], $token)->assertCreated()->json('data.id');
    $url = '/api/v1/designs/'.$id.'/renders';
    $this->postJson($url, ['format' => 'png', 'page_index' => 2], $token)->assertUnprocessable();
    $created = $this->postJson($url, ['format' => 'png', 'scale' => 2], $token)->assertAccepted();
    $statusUrl = $created->headers->get('Location');
    $status = $this->getJson($statusUrl, $token)->assertOk()->assertJsonPath('data.status', 'succeeded')
        ->assertJsonPath('data.width', 640)->assertJsonPath('data.height', 400)->assertJsonPath('data.design_revision', 1);
    $this->getJson($url, $token)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $created->json('data.id'));
    $artifactUrl = $status->json('data.download_url');
    $artifact = $this->get($artifactUrl, $token)->assertOk()->assertHeader('Content-Type', 'image/png')
        ->assertHeader('Content-Disposition', 'inline; filename="design-'.$id.'-rev1-p0.png"');
    expect($artifact->headers->get('Cache-Control'))->toContain('private', 'max-age=3600')
        ->and(substr($artifact->getContent(), 0, 8))->toBe("\x89PNG\r\n\x1a\n");
    $etag = '"'.hash('sha256', $artifact->getContent()).'"';
    $artifact->assertHeader('ETag', $etag);
    $this->get($artifactUrl, $token + ['If-None-Match' => $etag])->assertNotModified();
    Auth::forgetGuards();
    $other = sprint3Token();
    $this->getJson($statusUrl, $other)->assertForbidden();
    $this->getJson($artifactUrl, $other)->assertForbidden();
    $this->getJson($url, $other)->assertForbidden();
});

test('queued render snapshots the selected revision and replays its original location', function () {
    Queue::fake();
    Storage::fake('local');
    $token = sprint3Token();
    $document = sprint3Document();
    $created = $this->postJson('/api/v1/designs', ['title' => 'Queued render', 'document' => $document], $token)->assertCreated();
    $id = $created->json('data.id');
    $url = '/api/v1/designs/'.$id.'/renders';
    $readOnly = sprint3Token(['designs:write']);
    Auth::forgetGuards();
    $this->postJson($url, ['format' => 'svg'], $readOnly)->assertForbidden()->assertJsonPath('error.code', 'insufficient_scope');
    Auth::forgetGuards();
    $headers = $token + ['Idempotency-Key' => 'queued-render'];
    $request = ['format' => 'svg', 'page_index' => 1];
    $queued = $this->postJson($url, $request, $headers)->assertAccepted()->assertJsonPath('data.status', 'queued');
    $jobId = $queued->json('data.id');
    $location = $queued->headers->get('Location');
    $this->getJson($location.'/artifact', $token)->assertConflict()->assertJsonPath('error.code', 'render_not_ready');
    $this->postJson($url, $request, $headers)->assertAccepted()->assertHeader('Location', $location)->assertHeader('Idempotency-Replayed', 'true');
    $this->postJson($url, ['format' => 'png'], $headers)->assertConflict()->assertJsonPath('error.code', 'idempotency_conflict');
    Queue::assertPushed(ProcessRenderJob::class, 1);
    Queue::assertPushed(ProcessRenderJob::class, static fn ($job) => $job->renderJobId === $jobId);
    $this->postJson('/api/v1/designs/'.$id.'/commands', [
        'op' => 'set_text', 'page_id' => $document['pages'][1]['id'],
        'element_id' => $document['pages'][1]['elements'][0]['id'], 'text' => 'Updated page',
    ], $token + ['If-Match' => $created->headers->get('ETag')])->assertOk();
    $task = new ProcessRenderJob($jobId);
    app()->call([$task, 'handle']);
    app()->call([$task, 'handle']);
    $this->getJson($location, $token)->assertOk()->assertJsonPath('data.design_revision', 1)->assertJsonPath('data.page_index', 1);
    $this->get($location.'/artifact', $token)->assertOk()->assertHeader('Content-Type', 'image/svg+xml')
        ->assertSee('Second page', false)->assertDontSee('Updated page', false);
});

test('owned image references render inline and failures remain safe to poll', function () {
    Storage::fake('local');
    Queue::fake();
    $token = sprint3Token();
    $document = sprint3Document();
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKXkAAAAASUVORK5CYII=');
    $asset = DesignAsset::create(['id' => 'preview_image', 'user_id' => User::sole()->id]);
    $storage = app(AssetStorage::class);
    $storage->write('uploads/'.$asset->id, $png, 'image/png');
    $document['pages'][0]['elements'][] = [
        'id' => (string) Str::uuid(), 'type' => 'image', 'x' => 2, 'y' => 2, 'w' => 10, 'h' => 10,
        'fill' => '#ffffff', 'rotation' => 0, 'opacity' => 1, 'fileId' => $asset->id,
    ];
    $id = $this->postJson('/api/v1/designs', ['title' => 'Image render', 'document' => $document], $token)->assertCreated()->json('data.id');
    $resolver = app(StorageAssetResolver::class);
    $expected = 'data:image/png;base64,'.base64_encode($png);
    expect($resolver->resolve(['src' => '/api/images/'.$asset->id], Design::findOrFail($id)))->toBe($expected)
        ->and($resolver->resolve(['asset_id' => $asset->id], new Design(['id' => (string) Str::uuid()])))->toBeNull();

    $url = '/api/v1/designs/'.$id.'/renders';
    $created = $this->postJson($url, ['format' => 'svg'], $token)->assertAccepted();
    app()->call([new ProcessRenderJob($created->json('data.id')), 'handle']);
    $location = $created->headers->get('Location');
    $this->get($location.'/artifact', $token)->assertOk()->assertSee($expected, false);

    $created = $this->postJson($url, ['format' => 'png'], $token)->assertAccepted();
    $failedJob = RenderJob::findOrFail($created->json('data.id'));
    $failedJob->update(['snapshot' => ['document' => ['pages' => []], 'assets' => []]]);
    app()->call([new ProcessRenderJob($failedJob->id), 'handle']);
    $location = $created->headers->get('Location');
    $this->getJson($location, $token)->assertOk()->assertJsonPath('data.status', 'failed')
        ->assertJsonPath('data.error_code', 'invalid_page')->assertJsonPath('data.download_url', null);
    $this->getJson($location.'/artifact', $token)->assertConflict();
});

test('the database queue persists a render and a worker completes it', function () {
    Storage::fake('local');
    config(['queue.default' => 'database']);
    $token = sprint3Token(['designs:read', 'designs:write']);
    $id = $this->postJson('/api/v1/designs', ['title' => 'Database queue', 'document' => sprint3Document()], $token)
        ->assertCreated()->json('data.id');
    $response = $this->postJson('/api/v1/designs/'.$id.'/renders', ['format' => 'svg'],
        $token + ['Idempotency-Key' => 'database-queue'])->assertAccepted();
    $location = $response->headers->get('Location');
    $this->assertDatabaseCount('jobs', 1);
    $this->getJson($location, $token)->assertOk()->assertJsonPath('data.status', 'queued');

    $this->artisan('queue:work', ['connection' => 'database', '--once' => true])->assertSuccessful();

    $this->assertDatabaseCount('jobs', 0);
    $this->getJson($location, $token)->assertOk()->assertJsonPath('data.status', 'succeeded');
});
