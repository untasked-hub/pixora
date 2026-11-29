<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Design extends Model
{
    use SoftDeletes, StudioOwned;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'owner', 'user_id', 'name', 'document', 'revision', 'folder_id'];

    protected function casts(): array
    {
        return ['document' => 'array', 'revision' => 'integer'];
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(DesignFolder::class);
    }

    public function shareLinks(): HasMany
    {
        return $this->hasMany(DesignShareLink::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(DesignComment::class);
    }

    public function assets(): BelongsToMany
    {
        return $this->belongsToMany(DesignAsset::class, 'design_asset_references')->withTrashed();
    }
}
