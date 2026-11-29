<?php

namespace App\Policies;

use App\Models\DesignFolder;
use App\Models\User;

class DesignFolderPolicy
{
    public function view(?User $user, DesignFolder $resource, ?string $guest = null): bool
    {
        return $resource->belongsToOwner($user, $guest);
    }

    public function update(?User $user, DesignFolder $resource, ?string $guest = null): bool
    {
        return $this->view($user, $resource, $guest);
    }
}
