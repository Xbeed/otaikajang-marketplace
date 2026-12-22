<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Models\Order;
use Otaikajang\Marketplace\Payments\PaymentManager;
use Otaikajang\Marketplace\Payments\Webhooks;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Sandbox-only helper that simulates a signed payment webhook for an order
 * belonging to the current buyer. Refuses to run when sandbox mode is off.
 */
class SandboxCompleteController extends AbstractApiController
{
    public function __construct(
        protected SettingsRepositoryInterface $settings
    ) {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->actor($request);

        if (! $actor->exists) {
            return $this->guestError();
        }

        $id = $this->routeParam($request, 'id');
        $order = $id ? Order::find($id) : null;

        if (! $order || (! $actor->isAdmin() && (int) $order->user_id !== (int) $actor->id)) {
            return $this->error(404, 'not_found', 'Order not found.');
        }

        $method = strtolower((string) $order->payment_method);

        if (! PaymentManager::supports($method)) {
            return $this->error(422, 'validation_error', 'This order has no supported payment method.');
        }

        if (! Webhooks::sandboxEnabled($method, $this->settings)) {
            return $this->error(403, 'sandbox_disabled', 'Sandbox payments are disabled.');
        }

        if (! in_array($order->status, ['pending', 'processing'], true)) {
            return $this->error(409, 'invalid_order_state', 'This order cannot be paid.');
        }

        if (! $order->transaction_id) {
            $order->transaction_id = $method . '_sandbox_' . $order->id;
            $order->save();
        }

        $secret = Webhooks::secret($method, $this->settings);

        if ($secret === null) {
            return $this->error(503, 'sandbox_not_configured', 'The payment webhook secret is not configured.');
        }

        $payload = json_encode([
            'transaction_id' => $order->transaction_id,
            'status' => 'success',
            'order_id' => $order->id,
        ], JSON_UNESCAPED_SLASHES);

        $signature = Webhooks::sign($payload, $secret);

        if (! Webhooks::handle($method, $payload, $signature, $this->settings)) {
            return $this->error(400, 'payment_failed', 'Unable to complete the sandbox payment.');
        }

        $order->refresh();

        return new JsonResponse([
            'ok' => true,
            'status' => $order->status,
        ]);
    }
}
