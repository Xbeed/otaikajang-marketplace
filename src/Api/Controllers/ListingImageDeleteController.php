<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Laminas\Diactoros\Response\EmptyResponse;
use Otaikajang\Marketplace\Models\File;
use Otaikajang\Marketplace\Models\Listing;
use Otaikajang\Marketplace\Services\ListingImageStore;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

class ListingImageDeleteController extends AbstractApiController
{
    public function __construct(
        protected ListingImageStore $images
    ) {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->actor($request);

        if (! $actor->exists) {
            return $this->guestError();
        }

        $id = $this->routeParam($request, 'id');
        $file = $id ? File::find($id) : null;

        if (! $file || ! $file->is_listing_image) {
            return $this->error(404, 'not_found', 'Image not found.');
        }

        $listing = $file->listing_id ? Listing::whereVisibleTo($actor)->find($file->listing_id) : null;
        $allowed = $actor->isAdmin()
            || $actor->hasPermission('marketplace.editOthersListings')
            || ($listing && (int) $actor->id === (int) $listing->user_id);

        if (! $allowed) {
            return $this->error(403, 'permission_denied', 'You are not allowed to remove this image.');
        }

        $path = $file->path;
        $file->delete();
        $this->images->delete($path);

        return new EmptyResponse(204);
    }
}
