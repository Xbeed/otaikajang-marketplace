<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Models\Listing;
use Otaikajang\Marketplace\Models\Order;
use Otaikajang\Marketplace\Payments\PaymentManager;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

class PurchaseController extends AbstractApiController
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
        $listing = $id ? Listing::whereVisibleTo($actor)->find($id) : null;

        if (! $listing) {
            return $this->error(404, 'not_found', 'Listing not found.');
        }

        if (! $actor->can('purchase', $listing)) {
            return $this->error(403, 'permission_denied', 'You cannot purchase this listing.');
        }

        $body = $request->getParsedBody();
        $body = is_array($body) ? $body : [];
        $method = strtolower(trim((string) ($body['paymentMethod'] ?? $body['payment_method'] ?? 'toyyibpay')));
        $driver = PaymentManager::driver($method);

        if (! $driver) {
            return $this->error(422, 'validation_error', 'Unsupported payment method.');
        }

        if (Order::where('user_id', $actor->id)->where('listing_id', $listing->id)->where('status', 'completed')->exists()) {
            return $this->error(409, 'already_purchased', 'You have already purchased this listing.');
        }

        if (Order::where('user_id', $actor->id)->where('listing_id', $listing->id)->whereIn('status', ['pending', 'processing'])->exists()) {
            return $this->error(409, 'order_pending', 'You already have an order in progress for this listing.');
        }

        $order = new Order();
        $order->forceFill([
            'user_id' => $actor->id,
            'listing_id' => $listing->id,
            'amount' => $listing->price,
            'status' => 'pending',
            'payment_method' => $method,
        ])->save();

        if (! $driver->charge($order, $this->settings)) {
            $order->status = 'cancelled';
            $order->save();

            $detail = $method === 'toyyibpay' ? \Otaikajang\Marketplace\Payments\ToyyibPay::$lastError : null;

            return $this->error(
                502,
                'payment_initialization_failed',
                $detail ? 'Unable to start the payment: '.$detail : 'Unable to start the payment.'
            );
        }

        $order->refresh();

        return new JsonResponse([
            'data' => [
                'type' => 'orders',
                'id' => $order->id,
                'attributes' => [
                    'amount' => (string) $order->amount,
                    'status' => $order->status,
                    'paymentMethod' => $order->payment_method,
                    'transactionId' => $order->transaction_id,
                    'createdAt' => $order->created_at?->toIso8601String(),
                ],
            ],
            'meta' => [
                'redirect_url' => $driver->getRedirectUrl($order, $this->settings),
            ],
        ], 201);
    }
}
