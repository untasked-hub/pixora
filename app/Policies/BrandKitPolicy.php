<?php

namespace App\Policies;

use App\Models\BrandKit;
use App\Models\User;

class BrandKitPolicy
{
    public function view(?User $user, BrandKit $resource, ?string $guest = null): bool
    {
        return $resource->belongsToOwner($user, $guest);
    }

    public function update(?User $user, BrandKit $resource, ?string $guest = null): bool
    {
        return $this->view($user, $resource, $guest);
    }
}
