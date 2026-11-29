<?php

namespace App\Services;

use App\Models\Design;
use App\Models\DesignShareLink;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class SharedDesign
{
    public const TOKEN_PATTERN = '[A-Za-z0-9]{40,64}';
    public const UNAVAILABLE = 'This share link has expired or been revoked.';

    public function activeDesign(string $token): ?Design
    {
        try {
            return $this->find($token)[0];
        } catch (HttpResponseException|NotFoundHttpException|ModelNotFoundException) {
            return null;
        }
    }

    public function assetUrls(Design $design, string $token): object
    {
        return (object) $design->assets()->pluck('design_assets.id')->mapWithKeys(
            fn (string $id) => [$id => '/studio-api/images/'.$id.'?share='.$token],
        )->all();
    }

    /** @return array{Design, DesignShareLink} */
    public function find(string $token, bool $lock = false): array
    {
        $links = DesignShareLink::where('token', $token);
        $link = ($lock ? $links->lockForUpdate() : $links)->first();
        if ($link) {
            abort_unless($link->isActive(), response()->json(['error' => self::UNAVAILABLE], 410));
            $design = $link->design()->firstOrFail();
            return [$design, $link];
        }

        $legacy = Design::where('share_token', $token);
        $design = ($lock ? $legacy->sharedLock() : $legacy)->first();
        abort_unless($design, 404, 'This share link was turned off or does not exist.');

        return [$design, new DesignShareLink(['token' => $token, 'role' => 'remix'])];
    }
}
