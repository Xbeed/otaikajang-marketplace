<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Models\File;
use Otaikajang\Marketplace\Models\Order;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Lists the downloadable files for a completed order owned by the current user.
 * Only metadata and the download endpoint path are returned; presigned URLs are
 * issued on demand by DownloadController.
 */
class OrderDownloadsController extends AbstractApiController
{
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

        if ($order->status !== 'completed') {
            return $this->error(403, 'order_not_completed', 'This order has not been completed.');
        }

        $files = File::where('listing_id', $order->listing_id)
            ->where('is_listing_image', false)
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->get();

        return new JsonResponse([
            'data' => $files->map(fn (File $file) => [
                'type' => 'files',
                'id' => $file->id,
                'attributes' => [
                    'name' => $file->name,
                    'mimeType' => $file->mime_type,
                    'size' => (int) $file->size,
                    'isPrimary' => (bool) $file->is_primary,
                ],
                'links' => [
                    'download' => '/marketplace/downloads/' . $file->id,
                ],
            ])->all(),
        ]);
    }
}
