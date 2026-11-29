<?php

namespace App\Services;

use App\Models\Design;
use App\Models\DesignAsset;
use App\Policies\DesignAssetPolicy;
use App\Policies\DesignPolicy;
use Illuminate\Http\Request;

class DesignAssets
{
    public function __construct(private DesignAssetPolicy $policy, private DesignPolicy $designs) {}

    public function sync(Design $design, array $document, Request $request, ?string $share = null): void
    {
        $ids = [];
        foreach ($document['pages'] as $page) {
            foreach ($page['elements'] as $element) {
                if ($element['type'] === 'image') {
                    $ids[] = $element['fileId'];
                }
            }
        }

        // Legacy uploads have no ownership metadata and keep their existing URLs.
        $assets = DesignAsset::withTrashed()->findMany(array_unique($ids));
        $user = $request->user();
        $guest = $this->designs->guest($request);

        foreach ($assets as $asset) {
            abort_unless($this->policy->view($user, $asset, $guest, $share), 403, 'This design references an inaccessible image.');
        }

        $design->assets()->sync($assets->modelKeys());
    }
}
