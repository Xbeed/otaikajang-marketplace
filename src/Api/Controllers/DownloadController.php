<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Models\File;
use Otaikajang\Marketplace\Storage;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Returns a short-lived (15 minute) presigned download URL for a private file
 * after checking that the current actor may download it.
 */
class DownloadController extends AbstractApiController
{
    public function __construct(
        protected Storage $storage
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

        if (! $file) {
            return $this->error(404, 'not_found', 'File not found.');
        }

        if (! $actor->can('download', $file)) {
            return $this->error(403, 'permission_denied', 'You are not allowed to download this file.');
        }

        if (! $this->storage->configured()) {
            return $this->error(503, 'storage_not_configured', 'Private file storage is not configured.');
        }

        $url = $this->storage->presignedUrl($file->path, Storage::URL_TTL_SECONDS, $file->name);

        if ($url === null) {
            return $this->error(503, 'storage_unavailable', 'Unable to generate a download link.');
        }

        return new JsonResponse([
            'data' => [
                'type' => 'download-urls',
                'id' => $file->id,
                'attributes' => [
                    'url' => $url,
                    'expiresIn' => Storage::URL_TTL_SECONDS,
                    'expiresAt' => gmdate('Y-m-d\TH:i:s\Z', time() + Storage::URL_TTL_SECONDS),
                ],
            ],
        ]);
    }
}
