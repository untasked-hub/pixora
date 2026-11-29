<?php

namespace App\Http\Controllers;

use App\Models\DesignAsset;
use App\Policies\DesignAssetPolicy;
use App\Policies\DesignPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class MediaLibraryController extends Controller
{
    public function __construct(private DesignPolicy $owners, private DesignAssetPolicy $policy) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate(['q' => 'sometimes|nullable|string|max:160']);
        $assets = DesignAsset::ownedBy($request->user(), $this->owners->guest($request, true))
            ->nameSearch($filters['q'] ?? '', includeId: true)
            ->withCount('designs')->latest()->orderBy('id')->get()->map($this->serialize(...));

        return response()->json($request->is('api/*') ? ['data' => $assets] : $assets);
    }

    public function show(Request $request, DesignAsset $asset): JsonResponse
    {
        $this->authorizeAsset($request, $asset);

        return response()->json(['data' => $this->serialize($asset)]);
    }

    public function update(Request $request, DesignAsset $asset): JsonResponse
    {
        $this->authorizeAsset($request, $asset);
        $asset->update($request->validate(['name' => 'required|string|max:160']));
        $data = $this->serialize($asset);

        return response()->json($request->is('api/*') ? ['data' => $data] : $data);
    }

    public function destroy(Request $request, DesignAsset $asset): Response
    {
        $this->authorizeAsset($request, $asset);
        $asset->delete();

        return response()->noContent();
    }

    private function authorizeAsset(Request $request, DesignAsset $asset): void
    {
        abort_unless($this->policy->update($request->user(), $asset, $this->owners->guest($request)), 403);
    }

    private function serialize(DesignAsset $asset): array
    {
        return $asset->only('id', 'created_at') + [
            'name' => $asset->name,
            'mime_type' => $asset->mime_type,
            'byte_size' => $asset->byte_size,
            'width' => $asset->width,
            'height' => $asset->height,
            'url' => '/studio-api/images/'.$asset->id,
            'usage_count' => $asset->usageCount(),
        ];
    }
}
