<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class BrandKitDefaults
{
    public static function lock(?User $user, ?string $guest): void
    {
        if (DB::getDriverName() === 'pgsql') {
            $key = $user ? 'user:'.$user->id : 'guest:'.$guest;
            DB::select('SELECT pg_advisory_xact_lock(hashtext(?), hashtext(?))', ['pixora:brand-kit-default', $key]);
        }
        // SQLite serializes writers. Callers write before reading the current default.
    }
}
