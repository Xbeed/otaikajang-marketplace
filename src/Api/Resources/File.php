<?php

namespace Otaikajang\Marketplace\Api\Resources;

use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Flarum\Http\UrlGenerator;
use Illuminate\Database\Eloquent\Builder;
use Otaikajang\Marketplace\Models\File as FileModel;
use Otaikajang\Marketplace\Services\ListingImageStore;
use Tobyz\JsonApiServer\Context;

class File extends AbstractDatabaseResource
{
    public function __construct(
        protected UrlGenerator $url,
        protected ListingImageStore $images
    ) {
    }

    public function type(): string
    {
        return 'files';
    }

    public function model(): string
    {
        return FileModel::class;
    }

    public function scope(Builder $query, Context $context): void
    {
        $query->whereVisibleTo($context->getActor());
    }

    public function endpoints(): array
    {
        return [
            Endpoint\Index::make(),
            Endpoint\Show::make(),
            Endpoint\Delete::make()->authenticated()->can('delete'),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('name')
                ->description('File name.'),
            Schema\Str::make('mimeType')
                ->description('MIME type of the file.'),
            Schema\Integer::make('size')
                ->description('File size in bytes.'),
            Schema\Boolean::make('isPrimary')
                ->description('Whether this is the primary file of the listing.'),
            Schema\Boolean::make('isListingImage')
                ->description('Whether this file is a public gallery image on the listing.'),
            Schema\Str::make('url')
                ->description('Public URL of the file when it is a listing gallery image.')
                ->get(function (FileModel $file) {
                    if (! $file->is_listing_image) {
                        return null;
                    }

                    $path = $this->images->publicPath($file->path);

                    return $path !== null ? $this->url->to('forum')->path($path) : null;
                }),
            Schema\DateTime::make('createdAt'),
            Schema\DateTime::make('updatedAt'),
            Schema\Relationship\ToOne::make('listing')
                ->description('The listing this file belongs to.')
                ->type('listings')
                ->includable(),
            Schema\Relationship\ToOne::make('uploader')
                ->description('The user who uploaded the file.')
                ->type('users')
                ->includable(),
        ];
    }

    public function sorts(): array
    {
        return [
            SortColumn::make('createdAt')
                ->ascendingAlias('oldest')
                ->descendingAlias('newest'),
            SortColumn::make('name'),
            SortColumn::make('size'),
        ];
    }

    public function deleting(object $model, Context $context): void
    {
        if ($model instanceof FileModel && $model->is_listing_image) {
            $this->images->delete($model->path);
        }
    }
}
