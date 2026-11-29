<?php

namespace App\Policies;

use App\Models\RenderJob;
use App\Models\User;

class RenderJobPolicy
{
    public function view(User $user, RenderJob $job): bool
    {
        return $job->user_id === $user->id;
    }

    public function download(User $user, RenderJob $job): bool
    {
        return $this->view($user, $job);
    }
}
