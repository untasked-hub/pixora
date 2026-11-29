<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveDesignRequest;
use App\Models\BrandKit;
use App\Models\DesignAsset;
use App\Policies\BrandKitPolicy;
use App\Policies\DesignPolicy;
use App\Services\BrandKitDefaults;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BrandKitController extends Controller
{
    public function __construct(private DesignPolicy $owners, private BrandKitPolicy $policy) {}

    public function index(Request $request): JsonResponse
    {
        $kits = BrandKit::ownedBy($request->user(), $this->owners->guest($request, true))
            ->orderByDesc('is_default')->orderBy('name')->orderBy('id')->get()->map($this->serialize(...));

        return response()->json(['data' => $kits]);
    }

    public function show(Request $request, BrandKit $brandKit): JsonResponse
    {
        abort_unless($this->policy->view($request->user(), $brandKit, $this->owners->guest($request)), 403);

        return response()->json(['data' => $this->serialize($brandKit)]);
    }

    public function store(Request $request): JsonResponse
    {
        $kit = new BrandKit([
            'owner' => $this->owners->guest($request, true),
            'user_id' => $request->user()?->id,
        ]);

        return $this->save($request, $kit, 201);
    }

    public function update(Request $request, BrandKit $brandKit): JsonResponse
    {
        abort_unless($this->policy->update($request->user(), $brandKit, $this->owners->guest($request)), 403);

        return $this->save($request, $brandKit, 200);
    }

    public function destroy(Request $request, BrandKit $brandKit): Response
    {
        abort_unless($this->policy->update($request->user(), $brandKit, $this->owners->guest($request)), 403);
        $brandKit->delete();

        return response()->noContent();
    }

    private function save(Request $request, BrandKit $kit, int $status): JsonResponse
    {
        $required = $kit->exists ? 'sometimes|' : '';
        $font = Rule::in(SaveDesignRequest::FONT_FAMILIES);
        $data = $request->validate([
            'name' => $required.'required|string|max:120',
            'colors' => $required.'present|array|list|max:16',
            'colors.*' => 'required|array:name,hex',
            'colors.*.name' => 'required|string|max:60',
            'colors.*.hex' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'fonts' => $required.'required|array:heading,body,accent',
            'fonts.heading' => ['required_with:fonts', 'string', $font],
            'fonts.body' => ['required_with:fonts', 'string', $font],
            'fonts.accent' => ['nullable', 'string', $font],
            'logo_asset_ids' => $required.'present|array|list|max:8',
            'logo_asset_ids.*' => ['required', 'string', 'distinct', 'regex:/^[a-zA-Z0-9_-]{1,120}$/D'],
            'is_default' => 'sometimes|boolean',
        ]);
        $user = $request->user();
        $guest = $this->owners->guest($request);
        if (isset($data['logo_asset_ids']) && DesignAsset::ownedBy($user, $guest)
            ->whereIn('id', $data['logo_asset_ids'])->count() !== count($data['logo_asset_ids'])) {
            throw ValidationException::withMessages(['logo_asset_ids' => 'Choose images from your Media Library.']);
        }

        DB::transaction(function () use ($kit, $data, $user, $guest) {
            BrandKitDefaults::lock($user, $guest);
            if ($data['is_default'] ?? false) {
                $others = BrandKit::ownedBy($user, $guest)->where('is_default', true);
                if ($kit->exists) {
                    $others->whereKeyNot($kit->id);
                }
                $others->update(['is_default' => false]);
            }
            // Read the persisted state so a concurrent default change cannot leave stale attributes.
            if ($kit->exists) {
                $kit->refresh();
                abort_unless($this->policy->update($user, $kit, $guest), 403);
            }
            $kit->fill($data)->save();
        }, attempts: 3);

        return response()->json(['data' => $this->serialize($kit)], $status);
    }

    private function serialize(BrandKit $kit): array
    {
        return $kit->only('id', 'name', 'colors', 'fonts', 'logo_asset_ids', 'is_default', 'created_at', 'updated_at');
    }
}
