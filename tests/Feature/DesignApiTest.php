<?php

use App\Models\Design;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function apiUser(): User
{
    return User::create([
        'name' => 'API client',
        'email' => Str::uuid().'@example.test',
        'password' => 'pixora-test-password',
    ]);
}

function tokenHeaders(User $user, array $abilities): array
{
    return ['Authorization' => 'Bearer '.$user->createToken('test-client', $abilities)->plainTextToken];
}

function apiDocument(): array
{
    return json_decode(file_get_contents(__DIR__.'/../Fixtures/design-validation.json'), true, flags: JSON_THROW_ON_ERROR)['document'];
}

test('the public OpenAPI document describes scopes, writes, and preconditions', function () {
    $spec = $this->getJson('/api/v1/openapi.json')->assertOk()->json();
    expect($spec['openapi'])->toBe('3.1.0')
        ->and($spec['components']['securitySchemes']['bearerToken']['scheme'])->toBe('bearer')
        ->and($spec['components']['schemas']['Design']['required'])->toContain('studio_url', 'updated_at')
        ->and($spec['components']['schemas']['Design']['properties']['studio_url']['format'])->toBe('uri')
        ->and($spec['components']['parameters']['IfMatch']['name'])->toBe('If-Match')
        ->and($spec['components']['parameters']['IdempotencyKey']['name'])->toBe('Idempotency-Key')
        ->and($spec['paths']['/api/v1/designs/{design}']['get']['x-token-abilities'])->toBe(['designs:read'])
        ->and($spec['paths']['/api/v1/designs/{design}/commands']['post']['responses'])->toHaveKeys(['200', '409', '412', '428']);
});

test('templates are public and enforce the ability for supplied bearer tokens', function () {
    $manifest = json_decode(file_get_contents(public_path('templates-manifest.json')), true, flags: JSON_THROW_ON_ERROR);
    $this->getJson('/api/v1/templates')->assertOk()->assertJsonCount(18, 'data')->assertJsonPath('data', $manifest);
    $user = apiUser();
    $this->getJson('/api/v1/templates', tokenHeaders($user, ['designs:read']))
        ->assertForbidden()->assertJsonPath('error.code', 'insufficient_scope');
    Auth::forgetGuards();
    $this->getJson('/api/v1/templates', tokenHeaders($user, ['templates:read']))->assertOk();
    Auth::forgetGuards();
    $this->getJson('/api/v1/templates', tokenHeaders($user, ['*']))->assertOk();
    Auth::forgetGuards();
    $this->getJson('/api/v1/templates', ['Authorization' => 'Bearer invalid'])
        ->assertUnauthorized()->assertJsonPath('error.code', 'unauthenticated');
});

test('write and read tokens can create and inspect only their own designs', function () {
    $user = apiUser();
    $read = tokenHeaders($user, ['designs:read']);
    $write = tokenHeaders($user, ['designs:write']);
    $payload = ['title' => 'API draft', 'document' => apiDocument()];
    $this->post('/api/v1/designs', $payload)->assertUnauthorized()->assertJsonPath('error.code', 'unauthenticated');
    Auth::forgetGuards();
    $this->postJson('/api/v1/designs', $payload, $read)->assertForbidden()->assertJsonPath('error.code', 'insufficient_scope');
    Auth::forgetGuards();
    $created = $this->postJson('/api/v1/designs', $payload, $write)
        ->assertCreated()->assertHeader('ETag', '"rev-1"')
        ->assertJsonPath('data.title', 'API draft')->assertJsonPath('data.document.version', 2);
    $url = '/api/v1/designs/'.$created->json('data.id');
    Auth::forgetGuards();
    $this->getJson($url, $write)->assertForbidden()->assertJsonPath('error.code', 'insufficient_scope');
    Auth::forgetGuards();
    $this->postJson($url.'/commands', [], $read)->assertForbidden()->assertJsonPath('error.code', 'insufficient_scope');
    Auth::forgetGuards();
    $this->getJson($url, $read)->assertOk()->assertHeader('ETag', '"rev-1"')->assertExactJson($created->json());
    Auth::forgetGuards();
    $other = tokenHeaders(apiUser(), ['*']);
    $this->getJson($url, $other)->assertForbidden()->assertJsonPath('error.code', 'forbidden');
    $this->postJson($url.'/commands', [], $other)->assertForbidden()->assertJsonPath('error.code', 'forbidden');
});

test('template drafts retain their original response for equivalent retries', function () {
    $headers = tokenHeaders(apiUser(), ['*']) + ['Idempotency-Key' => 'new-template'];
    $payload = ['template_id' => 'gather-grow', 'title' => 'Greeting'];
    $created = $this->postJson('/api/v1/designs', $payload, $headers)->assertCreated()
        ->assertHeader('ETag', '"rev-1"')->assertJsonPath('data.document.width', 900);
    $replayed = $this->postJson('/api/v1/designs', array_reverse($payload, true), $headers)
        ->assertCreated()->assertHeader('Idempotency-Replayed', 'true')->assertHeader('ETag', '"rev-1"');
    expect($replayed->getContent())->toBe($created->getContent());
    $this->postJson('/api/v1/designs', ['title' => 'Different'] + $payload, $headers)
        ->assertConflict()->assertJsonPath('error.code', 'idempotency_conflict');
    expect(Design::count())->toBe(1);

    $this->postJson('/api/v1/designs', ['template_id' => 'unknown'], array_diff_key($headers, ['Idempotency-Key' => null]))
        ->assertNotFound()->assertJsonPath('error.code', 'template_not_found');
    $this->postJson('/api/v1/designs', ['document' => apiDocument()], array_diff_key($headers, ['Idempotency-Key' => null]))
        ->assertUnprocessable()->assertJsonPath('error.code', 'validation_failed');
});

test('commands update persisted text and replay the original response after revision advancement', function () {
    $headers = tokenHeaders(apiUser(), ['*']);
    $document = apiDocument();
    $id = $this->postJson('/api/v1/designs', ['title' => 'Draft', 'document' => $document], $headers)
        ->assertCreated()->json('data.id');
    $url = '/api/v1/designs/'.$id.'/commands';
    $payload = [
        'op' => 'set_text',
        'page_id' => $document['pages'][0]['id'],
        'element_id' => $document['pages'][0]['elements'][0]['id'],
        'text' => "  Updated\n",
    ];
    $this->postJson($url, $payload, $headers)->assertStatus(428)->assertJsonPath('error.code', 'precondition_required');

    $retry = $headers + ['If-Match' => '"rev-1"', 'Idempotency-Key' => 'first-edit'];
    $applied = $this->postJson($url, $payload, $retry)->assertOk()->assertHeader('ETag', '"rev-2"')
        ->assertJsonPath('data.revision', 2)
        ->assertJsonPath('data.document.pages.0.elements.0.text', $payload['text'])
        ->assertJsonPath('data.applied.element_id', $payload['element_id']);
    expect(Design::findOrFail($id)->document['pages'][0]['elements'][0]['text'])->toBe($payload['text']);

    $this->postJson($url, $payload, $headers + ['If-Match' => 'rev-1'])->assertStatus(412)
        ->assertJsonPath('error.code', 'stale_revision')->assertJsonPath('error.current_revision', 2)
        ->assertJsonPath('error.current_etag', '"rev-2"');
    $this->postJson($url, ['text' => ''] + $payload, $headers + ['If-Match' => '"2"'])
        ->assertOk()->assertHeader('ETag', '"rev-3"')->assertJsonPath('data.document.pages.0.elements.0.text', '');
    expect($this->postJson($url, $payload, $retry)->assertOk()->assertHeader('Idempotency-Replayed', 'true')
        ->assertHeader('ETag', '"rev-2"')->getContent())->toBe($applied->getContent());
    $this->postJson($url, ['text' => 'Different'] + $payload, $retry)
        ->assertConflict()->assertJsonPath('error.code', 'idempotency_conflict');
    expect(Design::findOrFail($id)->revision)->toBe(3);
});

test('commands reject missing targets, shape layers, and locked text', function () {
    $headers = tokenHeaders(apiUser(), ['designs:write']) + ['If-Match' => 'rev-1'];
    $document = apiDocument();
    $document['pages'][0]['elements'][0]['locked'] = true;
    $shape = $document['pages'][0]['elements'][0];
    $shape['id'] = (string) Str::uuid();
    $shape['type'] = 'rect';
    $document['pages'][0]['elements'][] = $shape;
    $id = $this->postJson('/api/v1/designs', ['title' => 'Draft', 'document' => $document], $headers)
        ->assertCreated()->json('data.id');
    $url = '/api/v1/designs/'.$id.'/commands';
    $payload = [
        'op' => 'set_text',
        'page_id' => $document['pages'][0]['id'],
        'element_id' => $document['pages'][0]['elements'][0]['id'],
        'text' => 'Updated',
    ];
    $this->postJson($url, $payload, $headers)->assertConflict()->assertJsonPath('error.code', 'element_locked');
    $this->postJson($url, ['element_id' => (string) Str::uuid()] + $payload, $headers)
        ->assertNotFound()->assertJsonPath('error.code', 'element_not_found');
    $this->postJson($url, ['page_id' => (string) Str::uuid()] + $payload, $headers)
        ->assertNotFound()->assertJsonPath('error.code', 'page_not_found');
    $this->postJson($url, ['element_id' => $shape['id']] + $payload, $headers)
        ->assertUnprocessable()->assertJsonPath('error.code', 'invalid_element_type');
    expect(Design::findOrFail($id)->revision)->toBe(1);
});
