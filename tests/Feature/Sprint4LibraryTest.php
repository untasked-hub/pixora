<?php

use App\Models\BrandKit;
use App\Models\Design;
use App\Models\DesignAsset;
use App\Models\DesignFolder;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

function sprint4Document(): array
{
    return ['name' => 'Original design', 'width' => 1080, 'height' => 1080, 'pages' => [
        ['id' => (string) Str::uuid(), 'bg' => '#ffffff', 'elements' => []],
    ]];
}

function sprint4Kit(array $overrides = []): array
{
    return array_replace([
        'name' => 'Studio identity',
        'colors' => [['name' => 'Background', 'hex' => '#222222'], ['name' => 'Accent', 'hex' => '#3377ff']],
        'fonts' => ['heading' => 'Lora', 'body' => 'DM Sans', 'accent' => null],
        'logo_asset_ids' => [],
        'is_default' => true,
    ], $overrides);
}

function sprint4User(): User
{
    return User::create(['name' => 'Library owner', 'email' => Str::uuid().'@example.test', 'password' => 'test-password']);
}

function sprint4Bearer(User $user, array $abilities = ['designs:read', 'designs:write']): array
{
    Auth::forgetGuards();

    return ['Authorization' => 'Bearer '.$user->createToken('library', $abilities)->plainTextToken];
}

test('guest media metadata and image references survive removal from the library', function () {
    Storage::fake('local');
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    $this->withSession(['studio_owner' => 'uploader']);
    $id = $this->post('/studio-api/images', ['image' => UploadedFile::fake()->createWithContent('My_Logo.png', $png)])
        ->assertCreated()->json('fileId');

    $this->getJson('/media?q=LOGO')->assertJsonCount(1)
        ->assertJsonPath('0.id', $id)->assertJsonPath('0.name', 'My_Logo.png')
        ->assertJsonPath('0.mime_type', 'image/png')->assertJsonPath('0.byte_size', strlen($png))
        ->assertJsonPath('0.width', 1)->assertJsonPath('0.height', 1)->assertJsonPath('0.usage_count', 0);
    $this->getJson('/media?q=%25')->assertExactJson([]);
    $this->getJson('/media?q='.strtoupper($id))->assertJsonCount(1);
    $this->patchJson('/media/'.$id, ['name' => str_repeat('a', 161)])->assertUnprocessable();
    $this->patchJson('/media/'.$id, ['name' => 'Élan logo'])->assertOk()->assertJsonPath('name', 'Élan logo');
    $this->getJson('/media?q='.urlencode('élan'))->assertJsonCount(1);

    $doc = sprint4Document();
    $doc['pages'][0]['elements'][] = [
        'id' => (string) Str::uuid(), 'type' => 'image', 'fileId' => $id, 'x' => 0, 'y' => 0,
        'w' => 100, 'h' => 100, 'rotation' => 0, 'opacity' => 1, 'fill' => '#ffffff',
    ];
    $design = $this->postJson('/studio-api/designs', ['document' => $doc, 'revision' => 0])->assertCreated()->json('id');
    $token = $this->postJson('/studio-api/designs/'.$design.'/share')->assertOk()->json('token');
    $this->getJson('/studio-api/media')->assertJsonPath('0.usage_count', 1);

    $this->withSession(['studio_owner' => 'other-browser']);
    $this->getJson('/media')->assertExactJson([]);
    $this->patchJson('/media/'.$id, ['name' => 'Other'])->assertForbidden();
    $this->deleteJson('/media/'.$id)->assertForbidden();

    $this->withSession(['studio_owner' => 'uploader']);
    $this->deleteJson('/media/'.$id)->assertNoContent();
    $this->assertSoftDeleted('design_assets', ['id' => $id]);
    $this->getJson('/media')->assertExactJson([]);
    $this->deleteJson('/media/'.$id)->assertNotFound();
    $this->putJson('/studio-api/designs/'.$design, ['document' => $doc, 'revision' => 1])->assertOk();
    expect(Design::findOrFail($design)->assets()->pluck('design_assets.id')->all())->toBe([$id]);
    $url = '/studio-api/images/'.$id;
    expect($this->get($url)->assertOk()->getContent())->toBe($png);

    $this->withSession(['studio_owner' => 'other-browser']);
    $this->get($url)->assertForbidden();
    $this->getJson('/studio-api/shared/'.$token)->assertJsonPath('assets.'.$id, $url.'?share='.$token);
    expect($this->get($url.'?share='.$token)->assertOk()->getContent())->toBe($png);

    $this->withSession(['studio_owner' => 'uploader']);
    $this->deleteJson('/designs/'.$design)->assertNoContent();
    $this->withSession(['studio_owner' => 'other-browser']);
    $this->getJson('/studio-api/shared/'.$token)->assertNotFound();
    $this->get($url.'?share='.$token)->assertForbidden();
});

test('Studio folders drive search and trash views and folder deletion unfiles designs', function () {
    $this->withSession(['studio_owner' => 'first']);
    $folder = $this->postJson('/folders', ['name' => 'Campaign', 'color' => '#ffffff'])->assertCreated()->json('data.id');
    $this->postJson('/folders', ['name' => ''])->assertUnprocessable();
    $this->patchJson('/folders/'.$folder, ['name' => 'Launch'])->assertOk()->assertJsonPath('data.name', 'Launch');
    $this->patchJson('/folders/'.$folder, ['color' => str_repeat('x', 25)])->assertUnprocessable();

    $id = $this->postJson('/studio-api/designs', ['document' => sprint4Document(), 'revision' => 0])->assertCreated()->json('id');
    $this->deleteJson('/designs/'.$id.'/force')->assertNotFound();
    $this->postJson('/designs/'.$id.'/restore')->assertNotFound();
    $this->patchJson('/designs/'.$id.'/folder', [])->assertUnprocessable();
    $this->patchJson('/designs/'.$id.'/folder', ['folder_id' => $folder])->assertNoContent();
    expect(Design::findOrFail($id)->folder->id)->toBe($folder);
    $this->getJson('/designs?q=ORIGINAL&folder_id='.$folder)->assertOk()->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.folder_id', $folder)->assertJsonPath('folders.0.designs_count', 1);
    $this->getJson('/studio-api/designs?library=1&folder_id=unfiled')->assertJsonCount(0, 'data');
    $this->getJson('/designs?folder_id=invalid')->assertUnprocessable();
    $this->deleteJson('/designs/'.$id)->assertNoContent();
    $this->getJson('/designs')->assertJsonCount(0, 'data')->assertJsonPath('trashed_count', 1);
    $this->getJson('/designs?trashed=1')->assertJsonPath('data.0.id', $id)->assertJsonPath('folders.0.designs_count', 0);

    $this->withSession(['studio_owner' => 'second']);
    $this->getJson('/designs?trashed=1')->assertJsonCount(0, 'data')->assertJsonCount(0, 'folders');
    $this->patchJson('/folders/'.$folder, ['name' => 'Other'])->assertForbidden();
    $this->deleteJson('/folders/'.$folder)->assertForbidden();
    $this->postJson('/designs/'.$id.'/restore')->assertNotFound();
    $this->deleteJson('/designs/'.$id.'/force')->assertNotFound();
    $other = $this->postJson('/studio-api/designs', ['document' => sprint4Document(), 'revision' => 0])->assertCreated()->json('id');
    $this->patchJson('/designs/'.$other.'/folder', ['folder_id' => $folder])->assertUnprocessable()->assertJsonValidationErrors('folder_id');

    $this->withSession(['studio_owner' => 'first']);
    $this->deleteJson('/folders/'.$folder)->assertNoContent();
    $this->assertDatabaseHas('designs', ['id' => $id, 'folder_id' => null]);
    $this->postJson('/designs/'.$id.'/restore')->assertNoContent();
    $this->getJson('/designs?folder_id=UNFILED')->assertJsonPath('data.0.id', $id)->assertJsonPath('trashed_count', 0);
    $this->deleteJson('/designs/'.$id)->assertNoContent();
    $this->deleteJson('/designs/'.$id.'/force')->assertNoContent();
    $this->assertDatabaseMissing('designs', ['id' => $id]);
});

test('API design and folder operations enforce ownership, abilities and revision semantics', function () {
    $owner = sprint4User();
    $headers = sprint4Bearer($owner);
    $this->getJson('/api/v1/designs')->assertUnauthorized();
    $folder = $this->postJson('/api/v1/folders', ['name' => 'Work'], $headers)->assertCreated()->json('data.id');
    $this->patchJson('/api/v1/folders/'.$folder, ['color' => '#123456'], $headers)->assertOk()->assertJsonPath('data.color', '#123456');
    $id = $this->postJson('/api/v1/designs', ['title' => 'Draft', 'document' => sprint4Document()], $headers)->assertCreated()->json('data.id');
    $url = '/api/v1/designs/'.$id;
    $this->patchJson($url, ['title' => '', 'folder_id' => 'bad'], $headers)->assertUnprocessable();
    $this->patchJson($url, ['title' => 'Folio', 'folder_id' => $folder], $headers)->assertOk()
        ->assertHeader('ETag', '"rev-2"')->assertJsonPath('data.document.name', 'Folio')->assertJsonPath('data.folder_id', $folder);
    $this->getJson('/api/v1/folders', $headers)->assertJsonPath('data.0.designs_count', 1);
    $this->getJson('/api/v1/designs?trashed=false&q=FOLIO&folder_id='.$folder, $headers)->assertJsonPath('data.0.id', $id);
    $this->getJson('/api/v1/designs?trashed=anything', $headers)->assertUnprocessable();

    $other = sprint4Bearer(sprint4User());
    $this->getJson('/api/v1/folders', $other)->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/designs', $other)->assertJsonCount(0, 'data');
    $this->patchJson($url, ['title' => 'Other'], $other)->assertForbidden();
    $this->deleteJson($url, [], $other)->assertForbidden();
    $this->deleteJson('/api/v1/folders/'.$folder, [], $other)->assertForbidden();
    $reader = sprint4Bearer($owner, ['designs:read']);
    $this->getJson($url, $reader)->assertOk();
    $this->deleteJson($url, [], $reader)->assertForbidden();
    Auth::forgetGuards();

    $this->deleteJson($url, [], $headers)->assertNoContent();
    $this->getJson($url, $headers)->assertNotFound();
    $this->getJson('/api/v1/designs', $headers)->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/designs?trashed=true', $headers)->assertJsonPath('data.0.id', $id);
    $this->getJson('/api/v1/folders', $headers)->assertJsonPath('data.0.designs_count', 0);
    Auth::forgetGuards();
    $this->postJson($url.'/restore', [], $other)->assertForbidden();
    Auth::forgetGuards();
    $this->postJson($url.'/restore', [], $headers)->assertOk()->assertHeader('ETag', '"rev-2"')->assertJsonPath('data.deleted_at', null);
    $this->postJson($url.'/restore', [], $headers)->assertNotFound();
    $this->patchJson($url, ['folder_id' => null], $headers)->assertOk()->assertJsonPath('data.folder_id', null);
    $this->deleteJson('/api/v1/folders/'.$folder, [], $headers)->assertNoContent();
});

test('API assets are ability-scoped and legacy nullable metadata is returned', function () {
    $owner = sprint4User();
    $asset = DesignAsset::create(['id' => 'legacy_id', 'user_id' => $owner->id]);
    $url = '/api/v1/assets/'.$asset->id;
    $this->getJson($url)->assertUnauthorized();
    $reader = sprint4Bearer($owner, ['designs:read']);
    $this->getJson('/api/v1/assets?q=LEGACY', $reader)->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', null);
    $this->getJson($url, $reader)->assertOk()->assertJsonPath('data.width', null)->assertJsonPath('data.usage_count', 0);
    $this->patchJson($url, ['name' => 'Name'], $reader)->assertForbidden();
    $other = sprint4Bearer(sprint4User());
    $this->getJson($url, $other)->assertForbidden();
    $this->deleteJson($url, [], $other)->assertForbidden();
    $writer = sprint4Bearer($owner, ['designs:write']);
    $this->getJson($url, $writer)->assertForbidden();
    $this->patchJson($url, ['name' => []], $writer)->assertUnprocessable();
    $this->patchJson($url, ['name' => 'Logo'], $writer)->assertOk()->assertJsonPath('data.name', 'Logo');
    $this->deleteJson($url, [], $writer)->assertNoContent();
    Auth::forgetGuards();
    $this->getJson($url, $reader)->assertNotFound();
});

test('Brand Kits validate their structure and support separate guest defaults and logo ownership', function () {
    $this->withSession(['studio_owner' => 'brand-browser']);
    $logo = DesignAsset::create(['id' => 'guest_logo', 'owner' => hash('sha256', 'brand-browser')]);
    $kit = sprint4Kit(['logo_asset_ids' => [$logo->id]]);
    $first = $this->postJson('/brand-kits', $kit)->assertCreated()->json('data.id');
    $second = $this->postJson('/brand-kits', sprint4Kit(['name' => 'Secondary', 'colors' => []]))->assertCreated()->json('data.id');
    $this->getJson('/brand-kits')->assertJsonPath('data.0.id', $second)->assertJsonPath('data.1.is_default', false);
    $this->patchJson('/brand-kits/'.$first, ['is_default' => true])->assertOk()->assertJsonPath('data.logo_asset_ids.0', $logo->id);
    $this->getJson('/brand-kits')->assertJsonPath('data.0.id', $first)->assertJsonPath('data.1.is_default', false);
    $this->postJson('/brand-kits', sprint4Kit([
        'name' => str_repeat('a', 121), 'fonts' => ['heading' => 'Unavailable'],
        'colors' => [['name' => 'Invalid', 'hex' => '#abc']], 'logo_asset_ids' => array_fill(0, 9, 'x'),
        'is_default' => 'yes',
    ]))->assertUnprocessable()->assertJsonValidationErrors(['name', 'fonts.heading', 'fonts.body', 'colors.0.hex', 'logo_asset_ids', 'is_default']);
    $this->patchJson('/brand-kits/'.$first, ['fonts' => []])->assertUnprocessable();
    $this->withSession(['studio_owner' => 'other-brand-browser']);
    $this->postJson('/brand-kits', $kit)->assertUnprocessable()->assertJsonValidationErrors('logo_asset_ids');
    $private = $this->postJson('/brand-kits', sprint4Kit())->assertCreated()->json('data.id');
    $this->getJson('/brand-kits')->assertJsonCount(1, 'data');
    $this->patchJson('/brand-kits/'.$first, ['name' => 'Other'])->assertForbidden();
    $this->deleteJson('/brand-kits/'.$first)->assertForbidden();
    $this->deleteJson('/brand-kits/'.$private)->assertNoContent();
    expect(BrandKit::findOrFail($first)->is_default)->toBeTrue();
});

test('claimed studio libraries retain trashed designs, folders, logos, and one account default', function () {
    $user = sprint4User();
    BrandKit::create(sprint4Kit(['name' => 'Account kit']) + ['user_id' => $user->id]);
    $guestKey = Str::random(64);
    $this->withSession(['studio_owner' => $guestKey]);
    $asset = DesignAsset::create(['id' => 'claim_logo', 'owner' => hash('sha256', $guestKey)]);
    $kit = $this->postJson('/brand-kits', sprint4Kit(['logo_asset_ids' => [$asset->id]]))->assertCreated()->json('data.id');
    $folder = $this->postJson('/folders', ['name' => 'Claim folder'])->assertCreated()->json('data.id');
    $id = $this->postJson('/studio-api/designs', ['document' => sprint4Document(), 'revision' => 0])->assertCreated()->json('id');
    $this->patchJson('/designs/'.$id.'/folder', ['folder_id' => $folder])->assertNoContent();
    $this->deleteJson('/designs/'.$id)->assertNoContent();
    $this->deleteJson('/media/'.$asset->id)->assertNoContent();

    $this->postJson('/studio-api/auth/login', ['email' => $user->email, 'password' => 'test-password'])->assertOk()->assertJsonPath('claimed', 1);
    expect(DesignAsset::withTrashed()->findOrFail($asset->id)->user_id)->toBe($user->id)
        ->and(DesignFolder::findOrFail($folder)->user_id)->toBe($user->id)
        ->and(BrandKit::findOrFail($kit)->user_id)->toBe($user->id)
        ->and(BrandKit::findOrFail($kit)->is_default)->toBeFalse();
    $this->getJson('/designs?trashed=1')->assertJsonPath('data.0.folder_id', $folder);
    $this->getJson('/brand-kits')->assertJsonPath('data.0.name', 'Account kit');
});

test('API Brand Kits are private and apply through revision-guarded commands', function () {
    $user = sprint4User();
    $headers = sprint4Bearer($user);
    $logo = DesignAsset::create(['id' => 'api_logo', 'user_id' => $user->id]);
    $payload = sprint4Kit(['logo_asset_ids' => [$logo->id]]);
    $kit = $this->postJson('/api/v1/brand-kits', $payload, $headers)->assertCreated()->json('data.id');
    $kitUrl = '/api/v1/brand-kits/'.$kit;
    $this->getJson('/api/v1/brand-kits', $headers)->assertJsonPath('data.0.id', $kit);
    $this->getJson($kitUrl, $headers)->assertOk()->assertJsonPath('data.fonts.heading', 'Lora');
    $this->patchJson($kitUrl, ['name' => 'Client brand'], $headers)->assertOk()->assertJsonPath('data.name', 'Client brand');
    $this->patchJson($kitUrl, ['logo_asset_ids' => ['unknown']], $headers)->assertUnprocessable();

    $doc = json_decode(file_get_contents(__DIR__.'/../Fixtures/brand-kit-parity.json'), true, flags: JSON_THROW_ON_ERROR)['document'];
    foreach ($doc['pages'] as &$page) {
        $page['elements'] = array_values(array_filter($page['elements'], fn ($element) => $element['type'] !== 'image'));
    }
    unset($page);
    $created = $this->postJson('/api/v1/designs', ['title' => 'Brand canvas', 'document' => $doc], $headers)->assertCreated();
    $document = $created->json('data.document');
    $url = '/api/v1/designs/'.$created->json('data.id').'/commands';
    $command = ['op' => 'apply_brand_kit', 'brand_kit_id' => $kit];
    $ifMatch = $headers + ['If-Match' => '"rev-1"'];
    $this->postJson($url, $command, $headers)->assertStatus(428);
    $this->postJson($url, ['op' => 'apply_brand_kit'], $ifMatch)->assertUnprocessable();
    $this->postJson($url, $command + ['scope' => 'page', 'page_id' => (string) Str::uuid()], $ifMatch)->assertNotFound();

    $other = sprint4Bearer(sprint4User());
    $this->getJson($kitUrl, $other)->assertForbidden();
    $this->patchJson($kitUrl, ['name' => 'Other kit'], $other)->assertForbidden();
    $this->deleteJson($kitUrl, [], $other)->assertForbidden();
    $this->postJson('/api/v1/brand-kits', $payload, $other)->assertUnprocessable();
    $foreignKit = $this->postJson('/api/v1/brand-kits', sprint4Kit(), $other)->assertCreated()->json('data.id');
    Auth::forgetGuards();
    $this->postJson($url, array_replace($command, ['brand_kit_id' => $foreignKit]), $ifMatch)->assertForbidden();

    $pageCommand = $command + ['scope' => 'page'];
    $applied = $this->postJson($url, $pageCommand, $ifMatch)->assertOk()
        ->assertHeader('ETag', '"rev-2"')->assertJsonPath('data.applied', $pageCommand)
        ->assertJsonPath('data.document.pages.0.bg', '#222222')
        ->assertJsonPath('data.document.pages.0.elements.0.font', 'Lora')
        ->assertJsonPath('data.document.pages.0.elements.0.fill', '#ffffff')
        ->assertJsonPath('data.document.pages.1', $document['pages'][1]);
    $this->postJson($url, $command, $ifMatch)->assertStatus(412);
    $this->postJson($url, $command, $headers + ['If-Match' => $applied->headers->get('ETag')])->assertOk()
        ->assertJsonPath('data.revision', 3)->assertJsonPath('data.document.pages.1.bg', '#222222');
    $this->deleteJson($kitUrl, [], $headers)->assertNoContent();
    $this->getJson($kitUrl, $headers)->assertNotFound();
});

test('OpenAPI describes Sprint 4 operations and referenced request and response schemas', function () {
    $spec = $this->getJson('/api/v1/openapi.json')->assertOk()->assertJsonPath('openapi', '3.1.0')->json();
    $operations = [
        'designs' => ['get'],
        'designs/{design}' => ['patch', 'delete'],
        'designs/{design}/restore' => ['post'],
        'assets' => ['get'],
        'assets/{asset}' => ['get', 'patch', 'delete'],
        'folders' => ['get', 'post'],
        'folders/{folder}' => ['patch', 'delete'],
        'brand-kits' => ['get', 'post'],
        'brand-kits/{brandKit}' => ['get', 'patch', 'delete'],
    ];
    foreach ($operations as $path => $methods) {
        foreach ($methods as $method) {
            $operation = $spec['paths']['/api/v1/'.$path][$method];
            expect($operation['x-token-abilities'])->toBe([$method === 'get' ? 'designs:read' : 'designs:write'])
                ->and($operation['responses'])->toHaveKeys(['401', '403']);
        }
    }
    $schemas = $spec['components']['schemas'];
    expect($schemas)->toHaveKeys(['Asset', 'DesignFolder', 'BrandKit', 'PatchDesign', 'ApplyBrandKit'])
        ->and($schemas['ApplyBrandKit']['properties']['op']['const'])->toBe('apply_brand_kit')
        ->and($schemas['DesignCommand']['oneOf'])->toContain(['$ref' => '#/components/schemas/ApplyBrandKit']);
});
