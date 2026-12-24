<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\User\User;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Services\SellerInfo;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

class AdminSellersController extends AbstractApiController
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

        $sellers = User::query()
            ->whereIn('id', function ($query) {
                $query->select('user_id')->from('marketplace_listings')->distinct();
            })
            ->orderBy('username')
            ->get()
            ->map(fn (User $seller) => $this->sellerInfo->forUser($seller))
            ->values()
            ->all();

        return new JsonResponse([
            'data' => $sellers,
        ]);
    }
}
