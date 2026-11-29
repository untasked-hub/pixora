<?php

namespace App\Services;

use App\Models\Design;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DesignWriter
{
    public function __construct(private DesignAssets $assets) {}

    public function create(Request $request, array $document, string $owner, ?string $share = null): Design
    {
        return DB::transaction(function () use ($request, $document, $owner, $share) {
            $document = DocumentVersionService::normalize($document);
            $design = Design::create([
                'id' => (string) Str::uuid(),
                'owner' => $owner,
                'user_id' => $request->user()?->id,
                'name' => $document['name'],
                'document' => $document,
                'revision' => 1,
            ]);
            $this->assets->sync($design, $document, $request, $share);

            return $design;
        });
    }

    public function replace(Request $request, Design $design, array $document, int $revision): bool
    {
        return DB::transaction(function () use ($request, $design, $document, $revision) {
            $document = DocumentVersionService::normalize($document);
            $updated = Design::query()->whereKey($design->id)->where('revision', $revision)->update([
                'name' => $document['name'],
                'document' => json_encode($document, JSON_THROW_ON_ERROR),
                'revision' => $revision + 1,
            ]);

            if ($updated) {
                $this->assets->sync($design, $document, $request);
                $design->refresh();
            }

            return (bool) $updated;
        });
    }
}
