<?php

namespace Otaikajang\Marketplace\Access;

use Flarum\User\Access\AbstractPolicy;
use Flarum\User\User;
use Otaikajang\Marketplace\Models\Listing;

class ListingPolicy extends AbstractPolicy
{
    public function view(User $actor, ?Listing $listing = null): bool
    {
        if (! $actor->hasPermission('marketplace.viewMarketplace')) {
            return false;
        }

        // List-level visibility is enforced by the model visibility scoper.
        if (! $listing) {
            return true;
        }

        if ($listing->status === 'active') {
            return true;
        }

        if ($actor->isAdmin() || $actor->hasPermission('marketplace.editOthersListings')) {
            return true;
        }

        return $actor->exists && (int) $actor->id === (int) $listing->user_id;
    }

    public function create(User $actor, $instance = null): bool
    {
        return $actor->exists && $actor->hasPermission('marketplace.submitListing');
    }

    public function update(User $actor, Listing $listing): bool
    {
        if ($actor->isAdmin() || $actor->hasPermission('marketplace.editOthersListings')) {
            return true;
        }

        return $actor->exists && (int) $actor->id === (int) $listing->user_id;
    }

    public function delete(User $actor, Listing $listing): bool
    {
        if ($actor->isAdmin() || $actor->hasPermission('marketplace.editOthersListings')) {
            return true;
        }

        return $actor->exists && (int) $actor->id === (int) $listing->user_id;
    }

    public function purchase(User $actor, Listing $listing): bool
    {
        if (! $actor->exists) {
            return false;
        }

        if ((int) $actor->id === (int) $listing->user_id) {
            return false;
        }

        return $listing->status === 'active' && $listing->isPurchasable();
    }
}
