<?php

use App\Models\Design;
use App\Models\DesignComment;
use App\Models\DesignShareLink;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

function collaborationDesign(): array
{
    $document = [
        'name' => 'Review draft', 'width' => 640, 'height' => 480,
        'pages' => array_map(fn () => ['id' => (string) Str::uuid(), 'bg' => '#ffffff', 'elements' => []], [1, 2]),
    ];

    return ['revision' => 0, 'document' => $document];
}

test('owners create, inspect, update and revoke scoped links', function () {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $path = "/studio-api/designs/$id/share-links";
    $this->postJson($path, ['role' => 'edit'])->assertUnprocessable();
    $this->postJson($path, ['role' => 'view', 'expires_in_hours' => 8761])->assertUnprocessable();
    $created = $this->postJson($path, ['role' => 'view', 'label' => 'Preview', 'expires_in_hours' => 24])
        ->assertCreated()->assertJsonStructure(['share_link' => ['expires_at'], 'url']);
    $token = $created->json('share_link.token');
    expect($token)->toHaveLength(64);
    expect($created->json('url'))->toEndWith('/share/'.$token);
    $this->get('/share/'.$token)->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->component('Welcome')->where('shareToken', $token));
    $this->getJson('/studio-api/shared/'.$token)->assertOk()->assertJsonPath('share_link.role', 'view');
    $this->getJson('/studio-api/shared/'.$token)->assertOk();
    $this->getJson($path)->assertOk()->assertJsonPath('share_links.0.access_count', 2)
        ->assertJsonMissingPath('share_links.0.guest_key');
    $item = $path.'/'.$created->json('share_link.id');
    $this->patchJson($item, ['role' => 'comment', 'label' => 'Review', 'expires_at' => null])
        ->assertOk()->assertJsonPath('share_link.role', 'comment')->assertJsonPath('share_link.expires_at', null);
    $this->deleteJson($item)->assertNoContent();
    $this->deleteJson($item)->assertNoContent();
    $this->getJson('/studio-api/shared/'.$token)->assertGone()
        ->assertExactJson(['error' => 'This share link has expired or been revoked.']);
    $this->getJson($path)->assertOk()->assertJsonPath('share_links.0.access_count', 2);
    $this->withSession(['studio_owner' => Str::random(64)]);
    $this->getJson($path)->assertNotFound();
    $this->patchJson($item, ['role' => 'remix'])->assertNotFound();
    $this->deleteJson($item)->assertNotFound();
});

test('share roles set the collaboration permissions', function (string $role, bool $comments, bool $remix) {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $token = $this->postJson("/studio-api/designs/$id/share-links", ['role' => $role])->assertCreated()->json('share_link.token');
    $path = '/studio-api/shared/'.$token;
    $this->withSession(['studio_owner' => Str::random(64)]);
    $this->getJson($path)->assertOk()->assertJsonPath('share_link.can_comment', $comments)->assertJsonPath('share_link.can_remix', $remix);
    $this->getJson($path.'/comments')->assertOk()->assertExactJson(['comments' => []]);
    $result = $this->postJson($path.'/comments', ['body' => 'Feedback', 'author_name' => 'Reviewer']);
    $result->assertStatus($comments ? 201 : 403);
    $this->patchJson($path.'/comments/'.($result->json('comment.id') ?? Str::uuid()), ['resolved' => true, 'author_name' => 'Reviewer'])
        ->assertStatus($comments ? 200 : 403);
    $this->postJson($path.'/remix')->assertStatus($remix ? 201 : 403);
})->with([['view', false, false], ['comment', true, false], ['remix', true, true]]);

test('expired links block every public action and legacy links retain remix access', function () {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $token = $this->postJson("/studio-api/designs/$id/share-links", [
        'role' => 'remix', 'expires_at' => now()->addHour()->setTimezone('America/Los_Angeles')->toIso8601String(),
    ])->assertCreated()->json('share_link.token');
    $path = '/studio-api/shared/'.$token;
    $comment = $this->postJson($path.'/comments', ['body' => 'First'])->assertCreated()->json('comment.id');
    $this->travel(2)->hours();
    $this->getJson($path)->assertGone();
    $this->getJson($path.'/comments')->assertGone();
    $this->postJson($path.'/comments', ['body' => 'Too late'])->assertGone();
    $this->patchJson($path.'/comments/'.$comment, ['resolved' => true])->assertGone();
    $this->postJson($path.'/remix')->assertGone();
    $legacy = $this->postJson("/studio-api/designs/$id/share")->assertOk()->json('token');
    $this->getJson('/studio-api/shared/'.$legacy)->assertOk()
        ->assertJsonPath('share_link.role', 'remix')->assertJsonPath('share_link.id', null);
    $this->postJson('/studio-api/shared/'.$legacy.'/remix')->assertCreated();
    $this->deleteJson("/studio-api/designs/$id/share")->assertNoContent();
    $this->getJson('/studio-api/shared/'.$legacy)->assertNotFound();
});

test('owners manage pinned and page threads with scoped parents, filters and cascading deletion', function () {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $other = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $path = "/studio-api/designs/$id/comments";
    $this->postJson($path, ['body' => 'Unpaired anchor', 'anchor_x' => 1])->assertJsonValidationErrors('anchor_y');
    $this->postJson($path, ['body' => 'Out of bounds', 'anchor_x' => 641, 'anchor_y' => 5])->assertJsonValidationErrors('anchor_x');
    $root = $this->postJson($path, [
        'page_index' => 1, 'anchor_x' => 42.5, 'anchor_y' => 9.5, 'layer_id' => 'logo',
        'body' => 'Check the logo', 'author_name' => 'Owner',
    ])->assertCreated()->assertJsonPath('comment.anchor_x', 42.5)->assertJsonPath('comment.layer_id', 'logo')->json('comment.id');
    $reply = $this->postJson($path, ['body' => 'Adjusted', 'parent_id' => $root])->assertCreated()
        ->assertJsonPath('comment.page_index', 1)->assertJsonPath('comment.parent_id', $root)->json('comment.id');
    $this->postJson("/studio-api/designs/$other/comments", ['body' => 'Cross-design', 'parent_id' => $root])
        ->assertJsonValidationErrors('parent_id');
    $this->patchJson("/studio-api/designs/$other/comments/$root", ['resolved' => true])->assertNotFound();
    $this->postJson($path, ['body' => 'Page-level'])->assertCreated()->assertJsonPath('comment.anchor_x', null);
    $this->patchJson($path.'/'.$reply, ['body' => 'Adjusted spacing'])->assertOk()->assertJsonPath('comment.body', 'Adjusted spacing');
    $this->patchJson($path.'/'.$reply, ['resolved' => true])->assertUnprocessable();
    $this->patchJson($path.'/'.$root, ['resolved' => true, 'author_name' => 'Owner'])
        ->assertOk()->assertJsonPath('comment.resolved_by_name', 'Owner');
    $this->getJson($path.'?status=open')->assertOk()->assertJsonCount(1, 'comments');
    $this->getJson($path.'?status=resolved&page_index=1')->assertOk()->assertJsonCount(2, 'comments');
    $this->getJson($path.'?status=resolved&page_index=0')->assertOk()->assertJsonCount(0, 'comments');
    $this->patchJson($path.'/'.$root, ['resolved' => false])->assertOk()->assertJsonPath('comment.resolved_at', null);
    $this->deleteJson($path.'/'.$root)->assertNoContent();
    $this->assertDatabaseMissing('design_comments', ['id' => $reply]);
    $this->withSession(['studio_owner' => Str::random(64)]);
    $this->getJson($path)->assertNotFound();
    $this->postJson($path, ['body' => 'Unauthorized'])->assertNotFound();
});

test('guest links and comments are claimed when the guest registers', function () {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $link = $this->postJson("/studio-api/designs/$id/share-links", ['role' => 'comment'])->assertCreated()->json('share_link');
    $comment = $this->postJson("/studio-api/shared/{$link['token']}/comments", ['body' => 'Guest feedback'])->assertCreated()->json('comment.id');
    $user = $this->postJson('/studio-api/auth/register', [
        'name' => 'Reviewer', 'email' => 'reviewer@example.test',
        'password' => 'collaboration-test', 'password_confirmation' => 'collaboration-test',
    ])->assertCreated()->json('user.id');
    expect(DesignShareLink::findOrFail($link['id'])->created_by_user_id)->toBe($user)
        ->and(DesignShareLink::findOrFail($link['id'])->guest_key)->toBeNull()
        ->and(DesignComment::findOrFail($comment)->author_user_id)->toBe($user)
        ->and(DesignComment::findOrFail($comment)->author_guest_key)->toBeNull();
    $this->getJson("/studio-api/designs/$id/share-links")->assertOk()->assertJsonCount(1, 'share_links');
    $this->getJson("/studio-api/designs/$id/comments")->assertOk()->assertJsonCount(1, 'comments');
});

test('REST collaboration routes enforce ownership and separate read and write abilities', function () {
    $user = User::create(['name' => 'Owner', 'email' => 'owner@example.test', 'password' => 'collaboration-test']);
    $id = (string) Str::uuid();
    $document = collaborationDesign()['document'];
    Design::create(['id' => $id, 'user_id' => $user->id, 'owner' => hash('sha256', 'collaboration-owner'), 'name' => $document['name'], 'document' => $document]);
    $read = ['Authorization' => 'Bearer '.$user->createToken('read', ['designs:read'])->plainTextToken];
    $write = ['Authorization' => 'Bearer '.$user->createToken('write', ['designs:write'])->plainTextToken];
    $other = User::create(['name' => 'Other', 'email' => 'other@example.test', 'password' => 'collaboration-test']);
    $otherHeaders = ['Authorization' => 'Bearer '.$other->createToken('other', ['*'])->plainTextToken];
    $path = "/api/v1/designs/$id";
    $this->getJson($path.'/share-links')->assertUnauthorized();
    Auth::forgetGuards();
    $this->getJson($path.'/comments', $write)->assertForbidden();
    Auth::forgetGuards();
    $this->postJson($path.'/share-links', ['role' => 'view'], $read)->assertForbidden();
    Auth::forgetGuards();
    $this->getJson($path.'/share-links', $otherHeaders)->assertNotFound();
    Auth::forgetGuards();
    $link = $this->postJson($path.'/share-links', ['role' => 'view'], $write)->assertCreated()->json('share_link.id');
    $this->patchJson($path.'/share-links/'.$link, ['role' => 'remix'], $write)->assertOk();
    $comment = $this->postJson($path.'/comments', ['body' => 'API feedback'], $write)->assertCreated()->json('comment.id');
    $this->patchJson($path.'/comments/'.$comment, ['resolved' => true], $write)->assertOk();
    Auth::forgetGuards();
    $this->getJson($path.'/share-links', $read)->assertOk()->assertJsonPath('share_links.0.role', 'remix');
    $this->getJson($path.'/comments?status=resolved', $read)->assertOk()->assertJsonPath('comments.0.id', $comment);
    Auth::forgetGuards();
    $this->deleteJson($path.'/share-links/'.$link, [], $write)->assertNoContent();
    $this->deleteJson($path.'/comments/'.$comment, [], $write)->assertNoContent();
});

test('OpenAPI describes collaboration schemas and operation abilities', function () {
    $spec = $this->getJson('/api/v1/openapi.json')->assertOk()->json();
    expect($spec['openapi'])->toBe('3.1.0')
        ->and($spec['components']['schemas'])->toHaveKeys(['ShareLink', 'DesignComment'])
        ->and($spec['paths']['/api/v1/designs/{design}/share-links']['get']['x-token-abilities'])->toBe(['designs:read'])
        ->and($spec['paths']['/api/v1/designs/{design}/comments/{comment}']['patch']['x-token-abilities'])->toBe(['designs:write'])
        ->and($spec['paths']['/studio-api/shared/{token}/comments']['post']['responses'])->toHaveKeys([201, 403, 410]);
});

test('scoped links authorize only referenced images and remix copies retain access', function () {
    \Illuminate\Support\Facades\Storage::fake('local');
    config(['filesystems.disks.untasked.url' => null, 'filesystems.disks.untasked.token' => null]);
    $upload = fn ($name) => $this->post('/studio-api/images', [
        'image' => \Illuminate\Http\UploadedFile::fake()->createWithContent($name, studioPng()),
    ])->assertCreated()->json();

    $image = $upload('shared.png');
    $private = $upload('private.png');
    $payload = collaborationDesign();
    $payload['document']['pages'][0]['elements'][] = [
        'id' => (string) Str::uuid(), 'type' => 'image', 'fileId' => $image['fileId'],
        'x' => 0, 'y' => 0, 'w' => 100, 'h' => 100, 'rotation' => 0, 'fill' => '#ffffff', 'opacity' => 1,
    ];
    $id = $this->postJson('/studio-api/designs', $payload)->assertCreated()->json('id');
    $owner = session('studio_owner');
    $links = "/studio-api/designs/$id/share-links";
    $view = $this->postJson($links, ['role' => 'view'])->assertCreated()->json('share_link');
    $remix = $this->postJson($links, ['role' => 'remix'])->assertCreated()->json('share_link');

    $visitor = Str::random(64);
    $this->withSession(['studio_owner' => $visitor]);
    $sharedImage = $this->getJson('/studio-api/shared/'.$view['token'])->assertOk()->json('assets.'.$image['fileId']);
    $this->get($sharedImage)->assertOk();
    $this->get($private['url'].'?share='.$view['token'])->assertForbidden();

    $this->withSession(['studio_owner' => $owner]);
    $this->deleteJson($links.'/'.$view['id'])->assertNoContent();
    $this->withSession(['studio_owner' => $visitor]);
    $this->get($sharedImage)->assertForbidden();
    $this->postJson('/studio-api/shared/'.$remix['token'].'/remix')->assertCreated();
    $this->get($image['url'])->assertOk();
});

test('logging in claims a guest review on a design owned by another account', function () {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $token = $this->postJson("/studio-api/designs/$id/share-links", ['role' => 'comment'])->assertCreated()->json('share_link.token');
    $reviewer = User::create(['name' => 'Reviewer', 'email' => 'guest-reviewer@example.test', 'password' => 'collaboration-test']);
    $this->withSession(['studio_owner' => Str::random(64)]);
    $comment = $this->postJson("/studio-api/shared/$token/comments", ['body' => 'Independent review'])->assertCreated()->json('comment.id');
    $this->postJson('/studio-api/auth/login', ['email' => $reviewer->email, 'password' => 'collaboration-test'])
        ->assertOk()->assertJsonPath('claimed', 0);
    $this->assertDatabaseHas('design_comments', ['id' => $comment, 'author_user_id' => $reviewer->id, 'author_guest_key' => null]);
    $this->getJson("/studio-api/designs/$id/comments")->assertNotFound();
});

test('the collaboration migration rolls back and preserves existing legacy shares', function () {
    $id = $this->postJson('/studio-api/designs', collaborationDesign())->assertCreated()->json('id');
    $legacy = $this->postJson("/studio-api/designs/$id/share")->assertOk()->json('token');
    $migration = require database_path('migrations/2026_11_27_000013_create_design_collaboration_tables.php');
    $migration->down();
    expect(Design::findOrFail($id)->share_token)->toBe($legacy);
    $migration->up();
    $this->getJson('/studio-api/shared/'.$legacy)->assertOk()->assertJsonPath('share_link.can_remix', true);
    $this->postJson("/studio-api/designs/$id/share-links", ['role' => 'comment'])->assertCreated();
});
