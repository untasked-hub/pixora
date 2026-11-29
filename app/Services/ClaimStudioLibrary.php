<?php

namespace App\Services;

use App\Models\BrandKit;
use App\Models\Design;
use App\Models\DesignAsset;
use App\Models\DesignFolder;
use App\Models\DesignComment;
use App\Models\DesignShareLink;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ClaimStudioLibrary
{
    public function claim(string $owner, int $userId): int
    {
        return DB::transaction(function () use ($owner, $userId) {
            $user = User::findOrFail($userId);
            BrandKitDefaults::lock($user, $owner);
            BrandKitDefaults::lock(null, $owner);
            DesignAsset::withTrashed()->ownedBy(null, $owner)->update(['user_id' => $userId]);
            DesignFolder::ownedBy(null, $owner)->update(['user_id' => $userId]);

            $kits = BrandKit::ownedBy(null, $owner);
            if (BrandKit::ownedBy($user, null)->where('is_default', true)->exists()) {
                (clone $kits)->where('is_default', true)->update(['is_default' => false]);
            }
            $kits->update(['user_id' => $userId]);

            DesignShareLink::where('guest_key', $owner)->whereNull('created_by_user_id')
                ->update(['created_by_user_id' => $userId, 'guest_key' => null]);
            DesignComment::where('author_guest_key', $owner)->whereNull('author_user_id')
                ->update(['author_user_id' => $userId, 'author_guest_key' => null]);

            return Design::withTrashed()->ownedBy(null, $owner)->update(['user_id' => $userId]);
        });
    }
}
