<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DesignShareLink extends Model
{
    use HasUuids;

    public const ROLES = ['view', 'comment', 'remix'];

    protected $fillable = ['token', 'label', 'role', 'expires_at', 'revoked_at', 'created_by_user_id', 'guest_key'];

    protected $hidden = ['guest_key', 'created_by_user_id'];

    protected $attributes = ['role' => 'view', 'access_count' => 0];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime', 'revoked_at' => 'datetime',
            'last_accessed_at' => 'datetime', 'access_count' => 'integer',
        ];
    }

    public function design(): BelongsTo
    {
        return $this->belongsTo(Design::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(DesignComment::class, 'share_link_id');
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->lessThanOrEqualTo(now());
    }

    public function isRevoked(): bool
    {
        return $this->revoked_at !== null;
    }

    public function isActive(): bool
    {
        return ! $this->isRevoked() && ! $this->isExpired();
    }

    public function canComment(): bool
    {
        return $this->isActive() && in_array($this->role, ['comment', 'remix'], true);
    }

    public function canRemix(): bool
    {
        return $this->isActive() && $this->role === 'remix';
    }

    public function metadata(): array
    {
        return $this->only('id', 'token', 'role', 'label', 'expires_at') + [
            'can_comment' => $this->canComment(),
            'can_remix' => $this->canRemix(),
        ];
    }
}
