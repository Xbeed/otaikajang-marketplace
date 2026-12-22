<?php

namespace Otaikajang\Marketplace\Access;

use Flarum\User\Access\AbstractPolicy;
use Flarum\User\User;
use Otaikajang\Marketplace\Models\Order;

class OrderPolicy extends AbstractPolicy
{
    public function view(User $actor, ?Order $order = null): bool
    {
        // List-level visibility is enforced by the model visibility scoper.
        if (! $order) {
            return true;
        }

        if ($actor->isAdmin()) {
            return true;
        }

        return $actor->exists && (int) $actor->id === (int) $order->user_id;
    }

    public function update(User $actor, Order $order): bool
    {
        // Only admins may adjust order state (e.g. via the payment flow).
        return $actor->isAdmin();
    }

    public function delete(User $actor, Order $order): bool
    {
        return $actor->isAdmin();
    }
}
