<?php

namespace Otaikajang\Marketplace\Payments;

use Flarum\Settings\SettingsRepositoryInterface;
use Otaikajang\Marketplace\Models\Order;

class Webhooks
{
    /**
     * Payload status values mapped to internal order statuses.
     */
    public const STATUS_MAP = [
        'success' => 'completed',
        'completed' => 'completed',
        'paid' => 'completed',
        'pending' => 'pending',
        'processing' => 'processing',
        'failure' => 'cancelled',
        'failed' => 'cancelled',
        'cancelled' => 'cancelled',
        'canceled' => 'cancelled',
        'refund' => 'refunded',
        'refunded' => 'refunded',
    ];

    /**
     * Handle an incoming ToyyibPay webhook.
     */
    public static function handleToyyibPay(string $payload, string $signature, SettingsRepositoryInterface $settings): bool
    {
        return self::handle('toyyibpay', $payload, $signature, $settings);
    }

    /**
     * Handle an incoming CHIP webhook.
     */
    public static function handleChip(string $payload, string $signature, SettingsRepositoryInterface $settings): bool
    {
        return self::handle('chip', $payload, $signature, $settings);
    }

    /**
     * Verify a webhook signature and apply the status transition to its order.
     *
     * Returns true when the webhook was authentic and processed (including
     * idempotent/stale events that were intentionally ignored), false when the
     * signature, payload or transaction reference was invalid.
     */
    public static function handle(string $method, string $payload, string $signature, SettingsRepositoryInterface $settings): bool
    {
        $method = strtolower($method);

        if (! PaymentManager::supports($method)) {
            return false;
        }

        $secret = self::secret($method, $settings);

        if ($secret === null || ! self::verifySignature($payload, $signature, $secret)) {
            return false;
        }

        $data = json_decode($payload, true);

        if (! is_array($data)) {
            return false;
        }

        $transactionId = $data['transaction_id'] ?? null;
        $rawStatus = strtolower(trim((string) ($data['status'] ?? '')));

        if (! is_string($transactionId) || $transactionId === '' || ! isset(self::STATUS_MAP[$rawStatus])) {
            return false;
        }

        $newStatus = self::STATUS_MAP[$rawStatus];
        $order = Order::where('transaction_id', $transactionId)->first();

        if (! $order) {
            return false;
        }

        if (! self::transitionAllowed((string) $order->status, $newStatus)) {
            // Duplicate or out-of-order events are acknowledged without changes.
            return true;
        }

        $order->status = $newStatus;
        $order->save();

        return true;
    }

    /**
     * Constant-time HMAC-SHA256 signature verification.
     */
    public static function verifySignature(string $payload, string $signature, string $secret): bool
    {
        $signature = strtolower(trim($signature));

        if ($secret === '' || $signature === '') {
            return false;
        }

        return hash_equals(hash_hmac('sha256', $payload, $secret), $signature);
    }

    /**
     * Sign a webhook payload with the given secret.
     */
    public static function sign(string $payload, string $secret): string
    {
        return hash_hmac('sha256', $payload, $secret);
    }

    /**
     * Resolve the webhook secret for a payment method (env var first, then settings).
     */
    public static function secret(string $method, SettingsRepositoryInterface $settings): ?string
    {
        $method = strtolower($method);

        if (! PaymentManager::supports($method)) {
            return null;
        }

        $envKey = 'MARKETPLACE_' . strtoupper($method) . '_WEBHOOK_SECRET';
        $fromEnv = getenv($envKey);

        if (is_string($fromEnv) && trim($fromEnv) !== '') {
            return trim($fromEnv);
        }

        $value = $settings->get('marketplace_' . $method . '_webhook_secret');

        if ($value === null || $value === '') {
            return null;
        }

        return (string) $value;
    }

    /**
     * Whether sandbox mode is enabled for a payment method.
     */
    public static function sandboxEnabled(string $method, SettingsRepositoryInterface $settings): bool
    {
        $method = strtolower($method);
        $value = $settings->get($method . '_sandbox_mode', '1');

        if (is_bool($value)) {
            return $value;
        }

        return filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true;
    }

    /**
     * Order state machine guard: terminal states do not regress and a completed
     * order may only transition to refunded.
     */
    public static function transitionAllowed(string $current, string $next): bool
    {
        if ($current === $next) {
            return false;
        }

        if (in_array($current, ['cancelled', 'refunded'], true)) {
            return false;
        }

        if ($current === 'completed') {
            return $next === 'refunded';
        }

        return in_array($next, ['pending', 'processing', 'completed', 'cancelled', 'refunded'], true);
    }
}
