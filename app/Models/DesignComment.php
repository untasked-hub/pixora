<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DesignComment extends Model
{
    use HasUuids;

    protected $fillable = [
        'parent_id', 'page_index', 'layer_id', 'anchor_x', 'anchor_y', 'author_name',
        'author_user_id', 'author_guest_key', 'share_link_id', 'body', 'resolved_at', 'resolved_by_name',
    ];

    protected $hidden = ['author_guest_key', 'author_user_id', 'share_link_id'];

    protected function casts(): array
    {
        return ['page_index' => 'integer', 'anchor_x' => 'float', 'anchor_y' => 'float', 'resolved_at' => 'datetime'];
    }

    public function design(): BelongsTo
    {
        return $this->belongsTo(Design::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function shareLink(): BelongsTo
    {
        return $this->belongsTo(DesignShareLink::class);
    }
}
