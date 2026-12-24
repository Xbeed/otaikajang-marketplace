<?php

namespace Otaikajang\Marketplace\Models;

use Flarum\Database\AbstractModel;
use Flarum\Database\ScopeVisibilityTrait;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class File extends AbstractModel
{
    use HasUuids;
    use ScopeVisibilityTrait;

    protected $table = 'marketplace_files';

    protected $keyType = 'string';

    public $timestamps = true;

    protected $casts = [
        'id' => 'string',
        'listing_id' => 'string',
        'uploader_id' => 'integer',
        'is_primary' => 'boolean',
        'is_listing_image' => 'boolean',
        'size' => 'integer',
    ];

    protected $fillable = [
        'listing_id',
        'uploader_id',
        'name',
        'path',
        'mime_type',
        'is_primary',
        'is_listing_image',
    ];

    public function listing(): BelongsTo
    {
        return $this->belongsTo(Listing::class, 'listing_id');
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploader_id');
    }

    public function isImage(): bool
    {
        return str_contains((string) $this->mime_type, 'image/');
    }
}
