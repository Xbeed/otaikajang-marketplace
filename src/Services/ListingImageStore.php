<?php

namespace Otaikajang\Marketplace\Services;

use Flarum\Foundation\Paths;
use Illuminate\Support\Str;
use Psr\Http\Message\UploadedFileInterface;
use RuntimeException;

/**
 * Stores public listing gallery images under public/assets/marketplace-images.
 */
class ListingImageStore
{
    public const MAX_IMAGES = 5;
    public const MAX_FILE_BYTES = 5 * 1024 * 1024;
    public const DIRECTORY = 'marketplace-images';

    private string $directory;

    public function __construct(Paths $paths)
    {
        $this->directory = $paths->public.'/assets/'.self::DIRECTORY;
    }

    public function directory(): string
    {
        return $this->directory;
    }

    public function ensureDirectory(): void
    {
        if (! is_dir($this->directory) && ! mkdir($this->directory, 0755, true) && ! is_dir($this->directory)) {
            throw new RuntimeException('Unable to create the listing image directory.');
        }
    }

    public function store(UploadedFileInterface $file, string $extension): string
    {
        $this->ensureDirectory();

        $filename = Str::uuid()->toString().'.'.$extension;
        $target = $this->directory.DIRECTORY_SEPARATOR.$filename;

        $file->moveTo($target);

        if (! is_file($target)) {
            throw new RuntimeException('Unable to store the uploaded image.');
        }

        @chmod($target, 0644);

        return self::DIRECTORY.'/'.$filename;
    }

    public function delete(?string $path): void
    {
        $path = ltrim((string) $path, '/');

        if ($path === '' || ! str_starts_with($path, self::DIRECTORY.'/') || str_contains($path, '..')) {
            return;
        }

        if (str_contains($path, '\\')) {
            return;
        }

        $filename = basename($path);
        $target = $this->directory.DIRECTORY_SEPARATOR.$filename;

        if (is_file($target)) {
            @unlink($target);
        }
    }

    public function publicPath(?string $path): ?string
    {
        $path = ltrim((string) $path, '/');

        if (
            $path === ''
            || ! str_starts_with($path, self::DIRECTORY.'/')
            || str_contains($path, '..')
            || str_contains($path, '\\')
        ) {
            return null;
        }

        return 'assets/'.$path;
    }
}
