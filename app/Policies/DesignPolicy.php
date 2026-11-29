<?php

namespace App\Policies;

use App\Models\Design;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DesignPolicy
{
    public function update(?User $user, Design $design, ?string $guest = null): bool
    {
        return $design->belongsToOwner($user, $guest);
    }

    public function view(?User $user, Design $design, ?string $guest = null, ?string $share = null): bool
    {
        return $this->update($user, $design, $guest) || $this->remix($design, $share);
    }

    public function remix(Design $design, ?string $share): bool
    {
        return ! $design->trashed() && $share !== null && $design->share_token !== null && hash_equals($design->share_token, $share);
    }

    public function owned(?User $user, ?string $guest): Builder
    {
        return Design::ownedBy($user, $guest);
    }

    public function guest(Request $request, bool $create = false): ?string
    {
        if (! $request->hasSession()) {
            return null;
        }

        if ($create && ! $request->session()->has('studio_owner')) {
            $request->session()->put('studio_owner', Str::random(64));
        }

        $key = $request->session()->get('studio_owner');

        return $key === null ? null : hash('sha256', $key);
    }
}
