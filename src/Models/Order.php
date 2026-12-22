<?php

namespace Otaikajang\Marketplace\Models;

use Flarum\Database\AbstractModel;
use Flarum\Database\ScopeVisibilityTrait;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Order extends AbstractModel
{
    use HasUuids;
    use ScopeVisibilityTrait;

    protected $table = 'marketplace_orders';

    protected $keyType = 'string';

    public $timestamps = true;

    protected $casts = [
        'id' => 'string',
        'user_id' => 'integer',
        'listing_id' => 'string',
        'amount' => 'decimal:2',
        'status' => 'string',
        'payment_method' => 'string',
        'transaction_id' => 'string',
    ];

    protected $fillable = [
        'user_id',
        'listing_id',
        'amount',
        'status',
        'payment_method',
        'transaction_id',
        'payment_details',
    ];

    protected $attributes = [
        'amount' => 0,
        'status' => 'pending',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function listing(): BelongsTo
    {
        return $this->belongsTo(Listing::class, 'listing_id');
    }

    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    public function isPending(): bool
    {
        return $this->status === 'pending';
    }
}
