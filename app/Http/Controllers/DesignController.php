<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveDesignRequest;
use App\Models\Design;
use App\Policies\DesignPolicy;
use App\Services\DesignWriter;
use App\Services\DesignLibrary;
use App\Services\ClaimStudioLibrary;
use App\Services\DocumentVersionService;
use App\Services\SharedDesign;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DesignController extends Controller
{
    public function __construct(private DesignPolicy $policy, private DesignWriter $writer, private DesignLibrary $library) {}

    private function scopeDesigns(Request $request)
    {
        return $this->policy->owned($request->user(), $this->policy->guest($request, true));
    }

    public function resumeKey(Request $request)
    {
        $this->policy->guest($request, true);
        return response()->json(['key' => $request->session()->get('studio_owner')]);
    }

    public function resume(Request $request)
    {
        $data = $request->validate(['key' => ['required', 'string', 'regex:/^[A-Za-z0-9]{64}$/']]);
        $ownerHash = hash('sha256', $data['key']);
        if ($user = $request->user()) {
            $claimed = app(ClaimStudioLibrary::class)->claim($ownerHash, $user->id);
            return response()->json(['designs' => $claimed]);
        }
        $request->session()->regenerate();
        $request->session()->put('studio_owner', $data['key']);
        $count = Design::ownedBy(null, $ownerHash)->count();
        return response()->json(['designs' => $count]);
    }

    public function index(Request $request)
    {
        $rows = $this->library->filtered($request)
            ->get(['id', 'name', 'updated_at', 'document', 'folder_id', 'deleted_at'])
            ->map(function ($row) {
                $doc = $row->document;
                $width = is_array($doc) ? (int) ($doc['width'] ?? 0) : 0;
                $height = is_array($doc) ? (int) ($doc['height'] ?? 0) : 0;
                $preview = is_array($doc) && isset($doc['pages'][0]) && is_array($doc['pages'][0]) ? $doc['pages'][0] : null;

                return [
                    'id' => $row->id,
                    'name' => $row->name,
                    'updated_at' => $row->updated_at,
                    'folder_id' => $row->folder_id,
                    'deleted_at' => $row->deleted_at,
                    'width' => ($width >= 100 && $width <= 4096) ? $width : null,
                    'height' => ($height >= 100 && $height <= 4096) ? $height : null,
                    'preview' => $preview,
                ];
            });

        if ($request->boolean('library') || $request->is('designs')) {
            return response()->json([
                'data' => $rows->values(),
                'folders' => $this->library->folders($request),
                'trashed_count' => $this->scopeDesigns($request)->onlyTrashed()->count(),
            ]);
        }

        return response()->json($rows->values());
    }

    public function lastSize(Request $request)
    {
        $latest = $this->scopeDesigns($request)
            ->orderByDesc('updated_at')->first(['document']);
        $document = $latest ? $latest->document : null;
        $width = is_array($document) ? (int) ($document['width'] ?? 0) : 0;
        $height = is_array($document) ? (int) ($document['height'] ?? 0) : 0;
        if ($width < 100 || $width > 4096 || $height < 100 || $height > 4096) {
            return response()->json(['width' => null, 'height' => null]);
        }
        return response()->json(['width' => $width, 'height' => $height]);
    }

    public function show(Request $request, string $id)
    {
        $design = $this->scopeDesigns($request)->where('id', $id)->first();
        abort_unless($design, 404);
        return response()->json(['id' => $design->id, 'revision' => $design->revision, 'document' => DocumentVersionService::normalize($design->document)]);
    }

    public function store(SaveDesignRequest $request)
    {
        $this->checkLimit($request);
        $design = $this->writer->create($request, $request->validated('document'), $this->policy->guest($request, true));

        return response()->json(['id' => $design->id, 'revision' => $design->revision], 201);
    }

    private function checkLimit(Request $request): void
    {
        $user = $request->user();
        $limit = $user ? 100 : 30;
        $message = $user
            ? 'Your account has reached the 100-design limit. Export a backup and delete an old design.'
            : 'This browser has reached the 30-design limit. Sign in to save more designs or export a backup.';
        abort_if($this->scopeDesigns($request)->count() >= $limit, 422, $message);
    }

    public function update(SaveDesignRequest $request, string $id)
    {
        $data = $request->validated();
        $design = $this->scopeDesigns($request)->findOrFail($id);
        abort_unless($this->writer->replace($request, $design, $data['document'], $data['revision']),
            409, 'This design changed in another tab. Export your edits before reopening.');

        return response()->json(['id' => $id, 'revision' => $design->revision]);
    }

    public function share(Request $request, string $id)
    {
        $query = $this->scopeDesigns($request)->where('id', $id);
        $design = (clone $query)->first(['share_token']);
        abort_unless($design, 404);
        $token = $design->share_token ?: Str::random(40);
        if (! $design->share_token) {
            $query->update(['share_token' => $token]);
        }
        return response()->json(['token' => $token]);
    }

    public function unshare(Request $request, string $id)
    {
        $updated = $this->scopeDesigns($request)->where('id', $id)->update(['share_token' => null]);
        abort_unless($updated, 404);
        return response()->noContent();
    }

    public function shared(string $token, SharedDesign $shares)
    {
        [$design, $link] = $shares->find($token);
        if ($link->exists) {
            $link->increment('access_count', 1, ['last_accessed_at' => now()]);
        }

        return response()->json([
            'name' => $design->name,
            'document' => DocumentVersionService::normalize($design->document),
            'assets' => $shares->assetUrls($design, $token),
            'share_link' => $link->metadata(),
            'comments' => $design->comments()->oldest()->orderBy('id')->get(),
        ]);
    }

    public function remix(Request $request, string $token, SharedDesign $shares)
    {
        return DB::transaction(function () use ($request, $token, $shares) {
            [$source, $link] = $shares->find($token, true);
            abort_unless($link->canRemix(), 403, 'This link does not allow remixing.');
            $this->checkLimit($request);
            $document = $source->document;
            $document['name'] = mb_substr('Remix of '.$document['name'], 0, 120);
            $copy = $this->writer->create($request, $document, $this->policy->guest($request, true), $token);

            return response()->json($copy->only('id', 'revision', 'document'), 201);
        });
    }

    public function move(Request $request, string $id)
    {
        $design = $this->scopeDesigns($request)->findOrFail($id);
        $data = $request->validate(['folder_id' => 'present|nullable|uuid']);
        $this->library->verifyFolder($request, $data['folder_id']);
        $design->update($data);

        return response()->noContent();
    }

    public function restore(Request $request, string $id)
    {
        $restored = $this->scopeDesigns($request)->onlyTrashed()->whereKey($id)->restore();
        abort_unless($restored, 404);

        return response()->noContent();
    }

    public function force(Request $request, string $id)
    {
        $deleted = $this->scopeDesigns($request)->onlyTrashed()->whereKey($id)->forceDelete();
        abort_unless($deleted, 404);

        return response()->noContent();
    }

    public function destroy(Request $request, string $id)
    {
        $deleted = $this->scopeDesigns($request)->where('id', $id)->delete();
        abort_unless($deleted, 404);
        return response()->noContent();
    }
}
