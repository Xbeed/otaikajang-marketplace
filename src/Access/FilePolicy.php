<?php

namespace Otaikajang\Marketplace\Access;

use Flarum\User\Access\AbstractPolicy;
use Flarum\User\User;
use Otaikajang\Marketplace\Models\File;
use Otaikajang\Marketplace\Models\Order;

class FilePolicy extends AbstractPolicy
{
    public function view(User $actor, ?File $file = null): bool
    {
        // List-level visibility is enforced by the model visibility scoper.
        if (! $file) {
            return true;
        }

        if ($actor->isAdmin()) {
            return true;
        }

        if ($file->uploader_id && $actor->exists && (int) $actor->id === (int) $file->uploader_id) {
            return true;
        }

        $listing = $file->listing;

        if ($listing && $listing->status === 'active') {
            return true;
        }

        if ($listing && $actor->exists && (int) $actor->id === (int) $listing->user_id) {
            return true;
        }

        return false;
    }

    public function download(User $actor, File $file): bool
    {
        if (! $actor->exists) {
            return false;
        }

        if ($actor->isAdmin()) {
            return true;
        }

        if ($file->uploader_id && (int) $actor->id === (int) $file->uploader_id) {
            return true;
        }

        $listing = $file->listing;

        if ($listing && (int) $actor->id === (int) $listing->user_id) {
            return true;
        }

        // Buyers may download files from listings they have a completed order for,
        // even if the listing was later archived or removed.
        return Order::where('user_id', $actor->id)
            ->where('listing_id', $file->listing_id)
            ->where('status', 'completed')
            ->exists();
    }

    public function update(User $actor, File $file): bool
    {
        return $actor->isAdmin() || ($actor->exists && (int) $actor->id === (int) $file->uploader_id);
    }

    public function delete(User $actor, File $file): bool
    {
        return $actor->isAdmin() || ($actor->exists && (int) $actor->id === (int) $file->uploader_id);
    }
}
