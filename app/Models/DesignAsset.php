<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class DesignAsset extends Model
{
    use SoftDeletes, StudioOwned;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'owner', 'user_id', 'name', 'mime_type', 'byte_size', 'width', 'height'];

    protected function casts(): array
    {
        return ['byte_size' => 'integer', 'width' => 'integer', 'height' => 'integer'];
    }

    public function usageCount(): int
    {
        return $this->designs_count ?? $this->designs()->count();
    }

    public function designs(): BelongsToMany
    {
        return $this->belongsToMany(Design::class, 'design_asset_references');
    }
}
