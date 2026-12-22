<?php

namespace Otaikajang\Marketplace\Payments;

use Flarum\Settings\SettingsRepositoryInterface;
use Otaikajang\Marketplace\Models\Order;

interface Driver
{
    public function name(): string;

    public function charge(Order $order, SettingsRepositoryInterface $settings): bool;

    public function verifyWebhook(string $payload, string $signature, SettingsRepositoryInterface $settings): bool;

    public function refund(Order $order, SettingsRepositoryInterface $settings): bool;

    public function getRedirectUrl(Order $order, SettingsRepositoryInterface $settings): string;
}