<?php

namespace App\Policies;

use App\Models\DesignAsset;
use Illuminate\Database\Eloquent\Builder;
use App\Models\User;

class DesignAssetPolicy
{
    public function __construct(private DesignPolicy $designs) {}

    public function update(?User $user, DesignAsset $asset, ?string $guest): bool
    {
        return $asset->belongsToOwner($user, $guest);
    }

    public function view(?User $user, DesignAsset $asset, ?string $guest, ?string $share = null): bool
    {
        return $this->update($user, $asset, $guest)
            || $asset->designs()->whereIn('designs.id', $this->designs->owned($user, $guest)->select('designs.id'))->exists()
            || ($share !== null && $asset->designs()->where(function (Builder $designs) use ($share) {
                $designs->where('share_token', $share)->orWhereHas('shareLinks', function (Builder $links) use ($share) {
                    $links->where('token', $share)->whereNull('revoked_at')
                        ->where(fn (Builder $expiry) => $expiry->whereNull('expires_at')->orWhere('expires_at', '>', now()));
                });
            })->exists());
    }
}
