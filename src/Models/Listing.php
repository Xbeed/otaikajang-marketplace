<?php

namespace Otaikajang\Marketplace\Models;

use Flarum\Database\AbstractModel;
use Flarum\Database\ScopeVisibilityTrait;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Listing extends AbstractModel
{
    use HasUuids;
    use ScopeVisibilityTrait;

    protected $table = 'marketplace_listings';

    protected $keyType = 'string';

    public $timestamps = true;

    protected $casts = [
        'id' => 'string',
        'user_id' => 'integer',
        'discussion_id' => 'integer',
        'title' => 'string',
        'description' => 'string',
        'price' => 'decimal:2',
        'status' => 'string',
        'type' => 'string',
        'is_featured' => 'boolean',
        'view_count' => 'integer',
        'download_count' => 'integer',
    ];

    protected $fillable = [
        'user_id',
        'discussion_id',
        'title',
        'description',
        'price',
        'status',
        'type',
        'is_featured',
    ];

    protected $attributes = [
        'price' => 0,
        'status' => 'draft',
        'type' => 'digital',
        'is_featured' => false,
        'view_count' => 0,
        'download_count' => 0,
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function discussion(): BelongsTo
    {
        return $this->belongsTo(\Flarum\Discussion\Discussion::class, 'discussion_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'listing_id');
    }

    public function files(): HasMany
    {
        return $this->hasMany(File::class, 'listing_id');
    }

    public function isPurchasable(): bool
    {
        return $this->status === 'active' && $this->price >= 0;
    }

    public function scopeActive($query)
    {
        return $query->where('status', 'active');
    }

    public function scopeByType($query, string $type)
    {
        return $query->where('type', $type);
    }
}
