<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Illuminate\Support\Str;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Models\Listing as ListingModel;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

class DiscussionController extends AbstractApiController
{
    public function __construct(
        protected SettingsRepositoryInterface $settings
    ) {}
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->actor($request);

        if (! $actor->exists) {
            return $this->guestError();
        }

        $listingId = $this->routeParam($request, 'listingId');

        if (! $listingId) {
            return $this->error(400, 'bad_request', 'Missing listing id parameter.');
        }

        $listing = ListingModel::whereVisibleTo($actor)->find($listingId);

        if (! $listing) {
            return $this->error(404, 'not_found', 'Listing not found.');
        }

        $body = [
            'title' => $listing->title,
            'description' => $listing->description ?? '',
            'price' => (string) $listing->price,
            'status' => $listing->status ?? 'draft',
            'type' => $listing->type ?? 'digital',
            'user_id' => $listing->user_id,
        ];

        return new JsonResponse([
            'data' => [
                'type' => 'discussions',
                'id' => 'd' . Str::uuid(),
                'attributes' => $body,
            ],
        ], 201);
    }
}
