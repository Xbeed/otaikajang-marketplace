<?php

namespace Otaikajang\Marketplace\Payments;

use Flarum\Settings\SettingsRepositoryInterface;
use Otaikajang\Marketplace\Models\Order;
use RuntimeException;
use Throwable;

class ToyyibPay implements Driver
{
    public static ?string $lastError = null;

    public function name(): string
    {
        return 'toyyibpay';
    }

    public static function userSecretKey(SettingsRepositoryInterface $settings): ?string
    {
        $fromEnv = getenv('TOYYIBPAY_USER_SECRET_KEY');

        if (is_string($fromEnv) && trim($fromEnv) !== '') {
            return trim($fromEnv);
        }

        $value = $settings->get('marketplace_toyyibpay_user_secret_key');

        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    public static function categoryCode(SettingsRepositoryInterface $settings): ?string
    {
        $fromEnv = getenv('TOYYIBPAY_CATEGORY_CODE');

        if (is_string($fromEnv) && trim($fromEnv) !== '') {
            return trim($fromEnv);
        }

        $value = $settings->get('marketplace_toyyibpay_category_code');

        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    public static function useDevGateway(SettingsRepositoryInterface $settings): bool
    {
        $value = $settings->get('marketplace_toyyibpay_use_dev_gateway', false);

        if (is_bool($value)) {
            return $value;
        }

        return filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? false;
    }

    public static function baseUrl(SettingsRepositoryInterface $settings): string
    {
        return self::useDevGateway($settings) ? 'https://dev.toyyibpay.com' : 'https://toyyibpay.com';
    }

    public function charge(Order $order, SettingsRepositoryInterface $settings): bool
    {
        self::$lastError = null;

        if ($order->status !== 'pending') {
            self::$lastError = 'Order is not pending.';

            return false;
        }

        if (Webhooks::environment($settings) !== 'production') {
            // Simulated sandbox payment: no external gateway call.
            $order->status = 'processing';
            $order->payment_method = 'toyyibpay';
            $order->transaction_id = 'toyyib_sandbox_'.$order->id;
            $order->save();

            return true;
        }

        $secretKey = self::userSecretKey($settings);
        $categoryCode = self::categoryCode($settings);

        if ($secretKey === null || $categoryCode === null) {
            self::$lastError = 'ToyyibPay credentials are not configured.';

            return false;
        }

        $baseUrl = self::baseUrl($settings);
        $user = $order->user;
        $listing = $order->listing;
        $amountCents = (int) round((float) $order->amount * 100);

        if ($amountCents < 100) {
            self::$lastError = 'ToyyibPay requires a bill amount of at least RM 1.00.';

            return false;
        }

        $email = trim((string) ($user?->email ?? ''));

        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $email = 'no-reply@'.parse_url(app()->url(), PHP_URL_HOST);
        }

        $phone = preg_replace('/\D+/', '', (string) ($user?->phone ?? '')) ?: '0123456789';

        $fields = [
            'userSecretKey' => $secretKey,
            'categoryCode' => $categoryCode,
            'billName' => mb_substr('Otaikajang '.$order->id, 0, 30),
            'billDescription' => mb_substr('Purchase: '.($listing?->title ?? 'Marketplace listing'), 0, 100),
            'billPriceSetting' => 1,
            'billPayorInfo' => 1,
            'billAmount' => $amountCents,
            'billReturnUrl' => app()->url('marketplace/dashboard'),
            'billCallbackUrl' => app()->url('api/marketplace/webhooks/toyyibpay'),
            'billExternalReferenceNo' => $order->id,
            'billTo' => mb_substr((string) ($user?->username ?? 'Customer'), 0, 60),
            'billEmail' => $email,
            'billPhone' => substr($phone, 0, 14),
            'billSplitPayment' => 0,
            'billSplitPaymentArgs' => '',
            'billPaymentChannel' => 2,
            'billContentEmail' => 'Thank you for your Otaikajang Marketplace purchase.',
            'billChargeToCustomer' => 1,
            'billExpiryDays' => 1,
        ];

        try {
            $billCode = $this->createBill($baseUrl.'/index.php/api/createBill', $fields);
        } catch (Throwable $e) {
            self::$lastError = $e->getMessage();

            return false;
        }

        $order->status = 'processing';
        $order->payment_method = 'toyyibpay';
        $order->transaction_id = $billCode;
        $order->payment_details = json_encode([
            'gateway' => self::useDevGateway($settings) ? 'toyyibpay_dev' : 'toyyibpay_production',
            'bill_code' => $billCode,
            'amount_cents' => $amountCents,
            'created_at' => date(DATE_ATOM),
        ]);
        $order->save();

        return true;
    }

    protected function createBill(string $endpoint, array $fields): string
    {
        $ch = curl_init($endpoint);

        if ($ch === false) {
            throw new RuntimeException('Unable to initialize payment request.');
        }

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $fields,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);

        $response = curl_exec($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($response === false || $error !== '') {
            throw new RuntimeException('ToyyibPay gateway could not be reached: '.$error);
        }

        if ($status < 200 || $status >= 300) {
            throw new RuntimeException('ToyyibPay returned HTTP '.$status.'.');
        }

        $decoded = json_decode((string) $response, true);

        if (is_array($decoded) && isset($decoded['status']) && strtolower((string) $decoded['status']) === 'error') {
            throw new RuntimeException('ToyyibPay rejected the bill: '.(string) ($decoded['msg'] ?? 'unknown error'));
        }

        $billCode = is_array($decoded) && isset($decoded[0]['BillCode'])
            ? (string) $decoded[0]['BillCode']
            : '';

        if ($billCode === '' && is_array($decoded) && isset($decoded['BillCode'])) {
            $billCode = (string) $decoded['BillCode'];
        }

        if ($billCode === '' || ! preg_match('/^[A-Za-z0-9_-]+$/', $billCode)) {
            $raw = trim((string) $response);
            $message = $raw !== '' && strlen($raw) <= 120 ? $raw : 'Unexpected response from ToyyibPay.';

            throw new RuntimeException('ToyyibPay did not return a bill code: '.$message);
        }

        return $billCode;
    }

    public function verifyWebhook(string $payload, string $signature, SettingsRepositoryInterface $settings): bool
    {
        $secret = Webhooks::secret('toyyibpay', $settings);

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
        if (Webhooks::environment($settings) === 'production') {
            $billCode = (string) $order->transaction_id;

            if ($billCode !== '' && preg_match('/^[A-Za-z0-9_-]+$/', $billCode)) {
                return self::baseUrl($settings).'/'.$billCode;
            }
        }

        return '/marketplace/dashboard';
    }
}
