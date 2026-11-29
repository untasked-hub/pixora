<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function authSampleDocument(string $name = 'Account Design', int $width = 1080, int $height = 1080): array
{
    return [
        'name' => $name,
        'width' => $width,
        'height' => $height,
        'pages' => [
            ['id' => (string) Str::uuid(), 'bg' => '#ffffff', 'elements' => []],
        ],
    ];
}

test('users can register, log out, and log back in to reopen saved designs', function () {
    $this->getJson('/studio-api/auth/me')
        ->assertOk()
        ->assertJsonPath('user', null)
        ->assertJsonStructure(['user', 'csrfToken']);

    $register = $this->postJson('/studio-api/auth/register', [
        'name' => '  Ada Lovelace  ',
        'email' => '  ADA@EXAMPLE.COM ',
        'password' => 'secret-pass-123',
        'password_confirmation' => 'secret-pass-123',
    ])->assertCreated();

    $register->assertJsonPath('user.name', 'Ada Lovelace')
        ->assertJsonPath('user.email', 'ada@example.com')
        ->assertJsonPath('claimed', 0)
        ->assertJsonStructure(['user' => ['id', 'name', 'email'], 'claimed', 'csrfToken']);

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Welcome')
            ->where('auth.user.email', 'ada@example.com')
            ->where('auth.user.name', 'Ada Lovelace')
        );

    $this->get('/dashboard')->assertOk();

    $created = $this->postJson('/studio-api/designs', [
        'revision' => 0,
        'document' => authSampleDocument('My Brand Poster', 1200, 1500),
    ])->assertCreated();
    $designId = $created->json('id');

    $this->putJson('/studio-api/designs/'.$designId, [
        'revision' => 1,
        'document' => authSampleDocument('My Brand Poster v2', 1200, 1500),
    ])->assertOk()->assertJsonPath('revision', 2);

    $this->postJson('/studio-api/auth/logout')
        ->assertOk()
        ->assertJsonPath('user', null)
        ->assertJsonStructure(['user', 'csrfToken']);

    // Guest session after logout does not see the account's design
    $this->getJson('/studio-api/designs')->assertOk()->assertExactJson([]);
    $this->getJson('/studio-api/designs/'.$designId)->assertNotFound();

    // Completely fresh session logs back in and recovers the saved design
    $this->flushSession();
    $this->postJson('/studio-api/auth/login', [
        'email' => 'ADA@example.com',
        'password' => 'secret-pass-123',
    ])->assertOk()
        ->assertJsonPath('user.email', 'ada@example.com')
        ->assertJsonPath('claimed', 0);

    $this->getJson('/studio-api/designs')
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.id', $designId)
        ->assertJsonPath('0.name', 'My Brand Poster v2');

    $this->getJson('/studio-api/designs/'.$designId)
        ->assertOk()
        ->assertJsonPath('document.name', 'My Brand Poster v2')
        ->assertJsonPath('revision', 2);

    $this->getJson('/studio-api/last-size')
        ->assertOk()
        ->assertExactJson(['width' => 1200, 'height' => 1500]);
});

test('guest designs are claimed on registration and on login', function () {
    // Guest 1 creates a design then registers
    $guestDesign1 = $this->postJson('/studio-api/designs', [
        'revision' => 0,
        'document' => authSampleDocument('Draft Before Signup'),
    ])->assertCreated()->json('id');

    $this->postJson('/studio-api/auth/register', [
        'name' => 'Grace Hopper',
        'email' => 'grace@example.com',
        'password' => 'compiler-1952',
        'password_confirmation' => 'compiler-1952',
    ])->assertCreated()
        ->assertJsonPath('claimed', 1);

    $this->getJson('/studio-api/designs')
        ->assertOk()
        ->assertJsonCount(1)
        ->assertJsonPath('0.id', $guestDesign1);

    $this->postJson('/studio-api/auth/logout')->assertOk();

    // Guest creates another design, then logs into existing account and claims it too
    $guestDesign2 = $this->postJson('/studio-api/designs', [
        'revision' => 0,
        'document' => authSampleDocument('Draft Before Login'),
    ])->assertCreated()->json('id');

    $this->postJson('/studio-api/auth/login', [
        'email' => 'grace@example.com',
        'password' => 'compiler-1952',
    ])->assertOk()
        ->assertJsonPath('claimed', 1);

    $designs = $this->getJson('/studio-api/designs')->assertOk()->assertJsonCount(2)->json();
    $ids = array_column($designs, 'id');
    expect($ids)->toContain($guestDesign1)->toContain($guestDesign2);
});

test('accounts are isolated from one another and invalid auth requests are rejected', function () {
    $alice = User::create([
        'name' => 'Alice',
        'email' => 'alice@example.com',
        'password' => 'alice-pass-123',
    ]);
    $bob = User::create([
        'name' => 'Bob',
        'email' => 'bob@example.com',
        'password' => 'bob-pass-1234',
    ]);

    $this->actingAs($alice);
    $aliceDesignId = $this->postJson('/studio-api/designs', [
        'revision' => 0,
        'document' => authSampleDocument('Alice Private'),
    ])->assertCreated()->json('id');

    // Switch to Bob
    $this->actingAs($bob);
    $this->getJson('/studio-api/designs')->assertOk()->assertExactJson([]);
    $this->getJson('/studio-api/designs/'.$aliceDesignId)->assertNotFound();
    $this->putJson('/studio-api/designs/'.$aliceDesignId, [
        'revision' => 1,
        'document' => authSampleDocument('Hacked'),
    ])->assertNotFound();
    $this->postJson('/studio-api/designs/'.$aliceDesignId.'/share')->assertNotFound();
    $this->deleteJson('/studio-api/designs/'.$aliceDesignId.'/share')->assertNotFound();
    $this->deleteJson('/studio-api/designs/'.$aliceDesignId)->assertNotFound();

    // Validation and wrong credentials
    $this->postJson('/studio-api/auth/logout')->assertOk();
    $this->postJson('/studio-api/auth/register', [
        'name' => '',
        'email' => 'alice@example.com',
        'password' => 'short',
        'password_confirmation' => 'mismatch',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['name', 'email', 'password']);

    $this->postJson('/studio-api/auth/login', [
        'email' => 'alice@example.com',
        'password' => 'wrong-password',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);
});

test('signed-in users can claim designs via resume key and have a 100-design quota', function () {
    // Create a guest design with a known resume key
    $guestId = $this->postJson('/studio-api/designs', [
        'revision' => 0,
        'document' => authSampleDocument('From Another Browser'),
    ])->assertCreated()->json('id');
    $resumeKey = $this->getJson('/studio-api/resume-key')->assertOk()->json('key');

    $this->flushSession();
    $user = User::create([
        'name' => 'Creator',
        'email' => 'creator@example.com',
        'password' => 'creator-pass-1',
    ]);
    $this->actingAs($user);

    $this->postJson('/studio-api/resume', ['key' => $resumeKey])
        ->assertOk()
        ->assertJsonPath('designs', 1);

    $this->getJson('/studio-api/designs')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $guestId);

    // 99 more brings total to 100, then 101st fails with 422
    $rows = [];
    for ($i = 0; $i < 99; $i++) {
        $rows[] = [
            'id' => (string) Str::uuid(),
            'owner' => hash('sha256', 'seed'),
            'user_id' => $user->id,
            'name' => 'Account Saved '.$i,
            'document' => json_encode(authSampleDocument('Account Saved '.$i)),
            'revision' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }
    DB::table('designs')->insert($rows);

    $this->postJson('/studio-api/designs', [
        'revision' => 0,
        'document' => authSampleDocument('Over Quota'),
    ])->assertUnprocessable();
});

test('auth endpoints keep their own rate limit after a busy editing session', function () {
    // Autosaves and other studio calls must not consume the login/register budget.
    for ($i = 0; $i < 15; $i++) {
        $this->getJson('/studio-api/auth/me')->assertOk();
    }

    $this->postJson('/studio-api/auth/register', [
        'name' => 'Busy Editor',
        'email' => 'busy@example.com',
        'password' => 'secret-pass-123',
        'password_confirmation' => 'secret-pass-123',
    ])->assertCreated();

    $this->postJson('/studio-api/auth/logout')->assertOk();

    $this->postJson('/studio-api/auth/login', [
        'email' => 'busy@example.com',
        'password' => 'secret-pass-123',
    ])->assertOk()->assertJsonPath('user.email', 'busy@example.com');
});
