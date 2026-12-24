<?php

namespace Otaikajang\Marketplace\Api\Controllers;

use Flarum\Http\UrlGenerator;
use Laminas\Diactoros\Response\JsonResponse;
use Otaikajang\Marketplace\Models\File;
use Otaikajang\Marketplace\Models\Listing;
use Otaikajang\Marketplace\Services\ListingImageStore;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\UploadedFileInterface;
use Throwable;

/**
 * Handles multipart uploads of up to five gallery images for a listing.
 */
class ListingImagesController extends AbstractApiController
{
    private const MIME_EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    public function __construct(
        protected ListingImageStore $images,
        protected UrlGenerator $url
    ) {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->actor($request);

        if (! $actor->exists) {
            return $this->guestError();
        }

        $listingId = $this->routeParam($request, 'id');
        $listing = $listingId ? Listing::whereVisibleTo($actor)->find($listingId) : null;

        if (! $listing) {
            return $this->error(404, 'not_found', 'Listing not found.');
        }

        if (! $actor->can('update', $listing)) {
            return $this->error(403, 'permission_denied', 'You are not allowed to edit this listing.');
        }

        $existingCount = File::where('listing_id', $listing->id)
            ->where('is_listing_image', true)
            ->count();

        $remaining = ListingImageStore::MAX_IMAGES - $existingCount;

        if ($remaining <= 0) {
            return $this->error(422, 'image_limit_reached', 'A listing can have up to 5 images.');
        }

        $files = $this->uploadedFiles($request);

        if ($files === []) {
            return $this->error(422, 'image_required', 'Select at least one image to upload.');
        }

        if (count($files) > $remaining) {
            return $this->error(
                422,
                'image_limit_reached',
                'A listing can have up to 5 images. You can add '.$remaining.' more.'
            );
        }

        $validated = [];

        foreach ($files as $file) {
            if (! $file instanceof UploadedFileInterface) {
                return $this->error(422, 'invalid_image', 'One of the selected files is not a valid upload.');
            }

            if ($file->getError() !== UPLOAD_ERR_OK) {
                return $this->error(422, 'upload_failed', 'One of the images could not be uploaded.');
            }

            $size = (int) $file->getSize();

            if ($size <= 0) {
                return $this->error(422, 'invalid_image', 'One of the selected images is empty.');
            }

            if ($size > ListingImageStore::MAX_FILE_BYTES) {
                return $this->error(422, 'image_too_large', 'Each image must be 5 MB or smaller.');
            }

            $tmp = $file->getStream()->getMetadata('uri');
            $mime = is_string($tmp) && is_file($tmp)
                ? (string) (new \finfo(FILEINFO_MIME_TYPE))->file($tmp)
                : (string) $file->getClientMediaType();

            if (! isset(self::MIME_EXTENSIONS[$mime])) {
                return $this->error(422, 'invalid_image_type', 'Images must be JPG, PNG, WEBP or GIF.');
            }

            if (! is_string($tmp) || ! is_file($tmp)) {
                return $this->error(422, 'upload_failed', 'One of the images could not be processed.');
            }

            $dimensions = @getimagesize($tmp);

            if ($dimensions === false) {
                return $this->error(422, 'invalid_image', 'One of the selected files is not a readable image.');
            }

            if (($dimensions[0] ?? 0) > 8000 || ($dimensions[1] ?? 0) > 8000) {
                return $this->error(422, 'image_too_large', 'Images must be 8000 pixels or smaller on each side.');
            }

            $validated[] = [
                'file' => $file,
                'mime' => $mime,
                'extension' => self::MIME_EXTENSIONS[$mime],
                'size' => $size,
                'name' => $this->safeName($file->getClientFilename(), self::MIME_EXTENSIONS[$mime]),
            ];
        }

        $stored = [];
        $records = [];

        try {
            foreach ($validated as $item) {
                $path = $this->images->store($item['file'], $item['extension']);
                $stored[] = $path;

                $record = new File();
                $record->listing_id = $listing->id;
                $record->uploader_id = $actor->id;
                $record->name = $item['name'];
                $record->path = $path;
                $record->mime_type = $item['mime'];
                $record->size = $item['size'];
                $record->is_primary = false;
                $record->is_listing_image = true;
                $record->save();

                $records[] = $record;
            }
        } catch (Throwable $e) {
            foreach ($stored as $path) {
                $this->images->delete($path);
            }

            foreach ($records as $record) {
                try {
                    $record->delete();
                } catch (Throwable) {
                }
            }

            return $this->error(500, 'upload_failed', 'Unable to save the uploaded images.');
        }

        return new JsonResponse([
            'data' => array_map(fn (File $file) => $this->filePayload($file), $records),
        ], 201);
    }

    /**
     * @return UploadedFileInterface[]
     */
    protected function uploadedFiles(ServerRequestInterface $request): array
    {
        $uploaded = $request->getUploadedFiles();
        $files = [];

        foreach (['images', 'image'] as $key) {
            $value = $uploaded[$key] ?? null;

            if ($value instanceof UploadedFileInterface) {
                $files[] = $value;
            } elseif (is_array($value)) {
                foreach ($value as $item) {
                    if ($item instanceof UploadedFileInterface) {
                        $files[] = $item;
                    }
                }
            }
        }

        return $files;
    }

    protected function safeName(?string $name, string $extension): string
    {
        $name = trim(basename(str_replace('\\', '/', (string) $name)));

        if ($name === '') {
            return 'image.'.$extension;
        }

        return mb_substr($name, 0, 200);
    }

    protected function filePayload(File $file): array
    {
        return [
            'type' => 'files',
            'id' => $file->id,
            'attributes' => [
                'name' => $file->name,
                'mimeType' => $file->mime_type,
                'size' => (int) $file->size,
                'isPrimary' => (bool) $file->is_primary,
                'isListingImage' => (bool) $file->is_listing_image,
                'url' => $this->images->publicPath($file->path) !== null
                    ? $this->url->to('forum')->path($this->images->publicPath($file->path))
                    : null,
            ],
        ];
    }
}
