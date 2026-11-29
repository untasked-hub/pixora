<?php

namespace App\Http\Controllers;

use App\Models\DesignFolder;
use App\Policies\DesignFolderPolicy;
use App\Policies\DesignPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class DesignFolderController extends Controller
{
    public function __construct(private DesignPolicy $owners, private DesignFolderPolicy $policy) {}

    public function index(Request $request): JsonResponse
    {
        $folders = DesignFolder::ownedBy($request->user(), $this->owners->guest($request, true))
            ->withCount('designs')->orderBy('name')->orderBy('id')->get()->map($this->serialize(...));

        return response()->json(['data' => $folders]);
    }

    public function store(Request $request): JsonResponse
    {
        $folder = DesignFolder::create($this->validateFolder($request) + [
            'owner' => $this->owners->guest($request, true),
            'user_id' => $request->user()?->id,
        ]);

        return response()->json(['data' => $this->serialize($folder)], 201);
    }

    public function update(Request $request, DesignFolder $folder): JsonResponse
    {
        abort_unless($this->policy->update($request->user(), $folder, $this->owners->guest($request)), 403);
        $folder->update($this->validateFolder($request));

        return response()->json(['data' => $this->serialize($folder->loadCount('designs'))]);
    }

    public function destroy(Request $request, DesignFolder $folder): Response
    {
        abort_unless($this->policy->update($request->user(), $folder, $this->owners->guest($request)), 403);
        $folder->delete();

        return response()->noContent();
    }

    private function validateFolder(Request $request): array
    {
        return $request->validate([
            'name' => ($request->isMethod('PATCH') ? 'sometimes|' : '').'required|string|max:120',
            'color' => 'sometimes|nullable|string|max:24',
        ]);
    }

    private function serialize(DesignFolder $folder): array
    {
        return $folder->only('id', 'name') + ['color' => $folder->color, 'designs_count' => $folder->designs_count ?? 0];
    }
}
