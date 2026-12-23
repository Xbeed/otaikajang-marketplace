<?php

namespace Otaikajang\Marketplace\Access;

use Flarum\User\Access\AbstractPolicy;
use Flarum\User\User;

/**
 * Handles model-less marketplace ability checks (such as creating a listing).
 */
class MarketplaceGlobalPolicy extends AbstractPolicy
{
    public function marketplaceCreateListing(User $actor): bool
    {
        return $actor->hasPermission('marketplace.submitListing');
    }
}
