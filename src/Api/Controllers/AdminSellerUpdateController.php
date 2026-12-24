<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Services\SellerInfo;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

class AdminSellerUpdateController extends AbstractApiController
{
    public function __construct(
        protected SellerInfo $sellerInfo
    ) {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->actor($request);

        if (! $actor->exists) {
            return $this->guestError();
        }

        if (! $actor->isAdmin()) {
            return $this->error(403, 'permission_denied', 'Only administrators can manage seller badges.');
        }

        $id = $this->routeParam($request, 'id');
        $user = $id && ctype_digit((string) $id) ? User::find((int) $id) : null;

        if (! $user) {
            return $this->error(404, 'not_found', 'User not found.');
        }

        $body = $request->getParsedBody();

        if (! is_array($body) || $body === []) {
            $decoded = json_decode((string) $request->getBody(), true);
            $body = is_array($decoded) ? $decoded : [];
        }

        $verified = array_key_exists('verified', $body)
            ? filter_var($body['verified'], FILTER_VALIDATE_BOOLEAN)
            : (bool) $user->marketplace_verified;
        $trusted = array_key_exists('trusted', $body)
            ? filter_var($body['trusted'], FILTER_VALIDATE_BOOLEAN)
            : (bool) $user->marketplace_trusted;

        $user->marketplace_verified = $verified;
        $user->marketplace_trusted = $trusted;
        $user->save();

        return new JsonResponse([
            'data' => $this->sellerInfo->forUser($user),
        ]);
    }
}
