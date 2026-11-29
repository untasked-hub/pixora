<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class BrandKit extends Model
{
    use HasUuids, StudioOwned;

    protected $fillable = ['owner', 'user_id', 'name', 'colors', 'fonts', 'logo_asset_ids', 'is_default'];

    protected $attributes = ['is_default' => false];

    protected function casts(): array
    {
        return ['colors' => 'array', 'fonts' => 'array', 'logo_asset_ids' => 'array', 'is_default' => 'boolean'];
    }
}
