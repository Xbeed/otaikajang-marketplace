<?php

namespace Otaikajang\Marketplace\Payments;

class PaymentManager
{
    public const METHODS = ['toyyibpay', 'chip'];

    public static function driver(string $method): ?Driver
    {
        return match (strtolower($method)) {
            'toyyibpay' => new ToyyibPay(),
            'chip' => new Chip(),
            default => null,
        };
    }

    public static function supports(string $method): bool
    {
        return self::driver($method) !== null;
    }
}
