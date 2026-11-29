<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

test('token management requires a web session and returns JSON to guests', function () {
    $this->get('/studio-api/tokens')->assertUnauthorized()->assertJsonStructure(['message']);
    $this->post('/studio-api/tokens', ['name' => 'Guest'])->assertUnauthorized();
    $this->delete('/studio-api/tokens/1')->assertUnauthorized();
});

test('an owner can issue, inspect and revoke a scoped expiring API token', function () {
    $this->freezeSecond();
    $owner = User::create(['name' => 'Token owner', 'email' => Str::uuid().'@example.test', 'password' => 'test-password']);
    $this->actingAs($owner, 'web');
    $this->postJson('/studio-api/tokens', ['name' => '', 'abilities' => ['*'], 'expires_in_days' => 366])
        ->assertUnprocessable()->assertJsonValidationErrors(['name', 'abilities.0', 'expires_in_days']);

    $issued = $this->postJson('/studio-api/tokens', [
        'name' => 'Read only', 'abilities' => ['designs:read'], 'expires_in_days' => 7,
    ])->assertCreated()->assertJsonPath('access_token.abilities', ['designs:read'])
        ->assertJsonPath('access_token.last_used_at', null)->assertHeaderContains('Cache-Control', 'no-store');
    $id = $issued->json('access_token.id');
    $plain = $issued->json('token');
    expect(is_string($plain) && strlen($plain) > 20)->toBeTrue();
    expect(Carbon::parse($issued->json('access_token.expires_at'))->eq(now()->addDays(7)))->toBeTrue();

    $this->getJson('/studio-api/tokens')->assertExactJson(['data' => [$issued->json('access_token')]]);
    Auth::forgetGuards();
    $headers = ['Authorization' => 'Bearer '.$plain];
    $this->getJson('/api/v1/designs', $headers)->assertOk();
    $this->postJson('/api/v1/designs', ['template_id' => 'make-room-for-wonder'], $headers)
        ->assertForbidden()->assertJsonPath('error.code', 'insufficient_scope');

    $other = User::create(['name' => 'Token owner', 'email' => Str::uuid().'@example.test', 'password' => 'test-password']);
    $this->actingAs($other, 'web')->getJson('/studio-api/tokens')->assertExactJson(['data' => []]);
    $this->deleteJson('/studio-api/tokens/'.$id)->assertNotFound();
    $this->actingAs($owner, 'web')->getJson('/studio-api/tokens')->assertJsonPath('data.0.last_used_at', now()->toISOString());
    $this->deleteJson('/studio-api/tokens/'.$id)->assertNoContent();
    $this->deleteJson('/studio-api/tokens/'.$id)->assertNotFound();

    Auth::forgetGuards();
    $this->getJson('/api/v1/designs', $headers)->assertUnauthorized();
});

test('omitted abilities grant all supported scopes without expiry', function () {
    $this->actingAs(User::create(['name' => 'Token owner', 'email' => Str::uuid().'@example.test', 'password' => 'test-password']), 'web')
        ->postJson('/studio-api/tokens', ['name' => 'Full workflow'])
        ->assertCreated()
        ->assertJsonPath('access_token.abilities', ['designs:read', 'designs:write', 'templates:read'])
        ->assertJsonPath('access_token.expires_at', null);
});
