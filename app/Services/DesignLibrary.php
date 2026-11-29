<?php

namespace App\Services;

use App\Models\Design;
use App\Models\DesignFolder;
use App\Policies\DesignFolderPolicy;
use App\Policies\DesignPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class DesignLibrary
{
    public function __construct(private DesignPolicy $owners, private DesignFolderPolicy $folders) {}

    public function designs(Request $request): Builder
    {
        return $this->owners->owned($request->user(), $this->owners->guest($request, true));
    }

    public function filtered(Request $request): Builder
    {
        $filters = $request->validate([
            'q' => 'sometimes|nullable|string|max:120',
            'folder_id' => ['nullable', 'string', 'regex:/^(unfiled|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/iD'],
            'trashed' => 'sometimes|in:0,1,true,false',
        ]);
        $query = $this->designs($request)->nameSearch($filters['q'] ?? '');
        if ($request->boolean('trashed')) {
            $query->onlyTrashed();
        }
        if (isset($filters['folder_id'])) {
            $folderId = strtolower($filters['folder_id']);
            $query->where('folder_id', $folderId === 'unfiled' ? null : $folderId);
        }

        return $query->orderByDesc('updated_at')->orderBy('id');
    }

    public function folders(Request $request): array
    {
        return DesignFolder::ownedBy($request->user(), $this->owners->guest($request, true))
            ->withCount('designs')->orderBy('name')->orderBy('id')->get()
            ->map(fn (DesignFolder $folder) => $folder->only('id', 'name', 'color', 'designs_count'))->all();
    }

    public function verifyFolder(Request $request, ?string $id): void
    {
        if ($id === null) {
            return;
        }

        $folder = DesignFolder::find($id);
        if (! $folder || ! $this->folders->view($request->user(), $folder, $this->owners->guest($request))) {
            throw ValidationException::withMessages(['folder_id' => 'Choose a folder from your library.']);
        }
    }
}
