<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RenderJob extends Model
{
    public const string QUEUED = 'queued';
    public const string PROCESSING = 'processing';
    public const string SUCCEEDED = 'succeeded';
    public const string FAILED = 'failed';

    public $incrementing = false;

    protected $keyType = 'string';
    protected $guarded = [];
    protected $hidden = ['snapshot', 'storage_key', 'user_id'];

    protected function casts(): array
    {
        return [
            'snapshot' => 'array', 'design_revision' => 'integer', 'page_index' => 'integer',
            'scale' => 'integer', 'byte_size' => 'integer', 'width' => 'integer', 'height' => 'integer',
            'started_at' => 'datetime', 'finished_at' => 'datetime',
        ];
    }

    public function design(): BelongsTo
    {
        return $this->belongsTo(Design::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
