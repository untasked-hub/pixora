<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DesignFolder extends Model
{
    use HasUuids, StudioOwned;

    protected $fillable = ['owner', 'user_id', 'name', 'color'];

    public function designs(): HasMany
    {
        return $this->hasMany(Design::class, 'folder_id');
    }
}
