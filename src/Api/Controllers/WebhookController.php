<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Payments\PaymentManager;
use Otaikajang\Marketplace\Payments\Webhooks;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Incoming payment provider webhooks.
 *
 * These routes are CSRF-exempt because they are authenticated by the HMAC
 * signature in the X-Marketplace-Signature header, not by a user session.
 */
class WebhookController extends AbstractApiController
{
    public function __construct(
        protected SettingsRepositoryInterface $settings
    ) {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $method = strtolower((string) $this->routeParam($request, 'method'));

        if (! PaymentManager::supports($method)) {
            return $this->error(404, 'not_found', 'Unknown payment provider.');
        }

        $body = $request->getBody();

        if ($body->isSeekable()) {
            $body->rewind();
        }

        $payload = (string) $body;

        // ToyyibPay sends server-side callbacks as form-encoded POST data with
        // an MD5 hash signature instead of the JSON + HMAC webhook format.
        if ($method === 'toyyibpay') {
            $post = $request->getParsedBody();

            if (! is_array($post) || $post === []) {
                parse_str($payload, $post);
            }

            if (isset($post['hash'], $post['order_id'], $post['status'])) {
                if (! Webhooks::handleToyyibPayCallback($post, $this->settings)) {
                    return $this->error(401, 'invalid_webhook', 'Invalid ToyyibPay callback signature or payload.');
                }

                return new JsonResponse(['ok' => true]);
            }
        }

        $signature = trim($request->getHeaderLine('X-Marketplace-Signature'));

        if ($signature === '') {
            $signature = trim($request->getHeaderLine('X-Signature'));
        }

        if (! Webhooks::handle($method, $payload, $signature, $this->settings)) {
            return $this->error(401, 'invalid_webhook', 'Invalid signature or payload.');
        }

        return new JsonResponse(['ok' => true]);
    }
}
