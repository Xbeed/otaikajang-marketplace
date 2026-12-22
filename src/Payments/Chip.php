<?php

namespace Otaikajang\Marketplace\Payments;

use Flarum\Settings\SettingsRepositoryInterface;
use Otaikajang\Marketplace\Models\Order;

class Chip implements Driver
{
    public function name(): string
    {
        return 'chip';
    }

    public function charge(Order $order, SettingsRepositoryInterface $settings): bool
    {
        if (! Webhooks::sandboxEnabled('chip', $settings)) {
            // Production API integration is intentionally not enabled in Phase 1;
            // only sandbox credentials are used on staging.
            return false;
        }

        if ($order->status !== 'pending') {
            return false;
        }

        $order->status = 'processing';
        $order->payment_method = 'chip';
        $order->transaction_id = 'chip_sandbox_' . $order->id;
        $order->save();

        return true;
    }

    public function verifyWebhook(string $payload, string $signature, SettingsRepositoryInterface $settings): bool
    {
        $secret = Webhooks::secret('chip', $settings);

        return $secret !== null && Webhooks::verifySignature($payload, $signature, $secret);
    }

    public function refund(Order $order, SettingsRepositoryInterface $settings): bool
    {
        if ($order->status !== 'completed') {
            return false;
        }

        $order->status = 'refunded';
        $order->save();

        return true;
    }

    public function getRedirectUrl(Order $order, SettingsRepositoryInterface $settings): string
    {
        return '/marketplace/dashboard';
    }
}
