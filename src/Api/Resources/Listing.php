<?php

namespace Otaikajang\Marketplace\Api\Resources;

use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Illuminate\Database\Eloquent\Builder;
use Otaikajang\Marketplace\Models\Listing as ListingModel;
use Otaikajang\Marketplace\Models\File as FileModel;
use Otaikajang\Marketplace\Models\Order as OrderModel;
use Otaikajang\Marketplace\Services\AutoDiscussionPublisher;
use Otaikajang\Marketplace\Services\ListingImageStore;
use Otaikajang\Marketplace\Services\SellerInfo;
use Tobyz\JsonApiServer\Context;

class Listing extends AbstractDatabaseResource
{
    public function __construct(
        protected AutoDiscussionPublisher $publisher,
        protected SellerInfo $sellerInfo,
        protected ListingImageStore $images
    ) {
    }

    public function type(): string
    {
        return 'listings';
    }

    public function model(): string
    {
        return ListingModel::class;
    }

    public function scope(Builder $query, Context $context): void
    {
        $query->whereVisibleTo($context->getActor());

        $params = $context->request->getQueryParams();
        $userId = $params['userId'] ?? null;

        if (is_scalar($userId) && ctype_digit((string) $userId)) {
            $query->where('user_id', (int) $userId);
        }
    }

    public function endpoints(): array
    {
        return [
            Endpoint\Index::make(),
            Endpoint\Show::make(),
            Endpoint\Create::make()->authenticated()->can('marketplaceCreateListing'),
            Endpoint\Update::make()->authenticated()->can('update'),
            Endpoint\Delete::make()->authenticated()->can('delete'),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('title')
                ->description('Title of the listing.')
                ->requiredOnCreate()
                ->writable(),
            Schema\Str::make('description')
                ->description('Detailed description of the listing.')
                ->nullable()
                ->writable(),
            Schema\Number::make('price')
                ->description('Price of the listing.')
                ->writable(),
            Schema\Str::make('status')
                ->description('Lifecycle status: draft, active, archived or sold.')
                ->nullable()
                ->writable(),
            Schema\Str::make('type')
                ->description('Listing type: physical, digital, service or subscription.')
                ->nullable()
                ->writable(),
            Schema\Boolean::make('isFeatured')
                ->description('Whether the listing is featured.'),
            Schema\Integer::make('discussionId')
                ->description('ID of the auto-created Flarum discussion, if any.'),
            Schema\Integer::make('viewCount'),
            Schema\Integer::make('downloadCount'),
            Schema\Str::make('sellerName')
                ->description('Display name of the listing owner.')
                ->get(fn (ListingModel $listing) => $listing->user?->display_name ?: $listing->user?->username),
            Schema\Str::make('sellerSlug')
                ->description('Username/slug of the listing owner for profile links.')
                ->get(fn (ListingModel $listing) => $listing->user?->username),
            Schema\Str::make('sellerAvatarUrl')
                ->description('Avatar URL of the listing owner.')
                ->get(fn (ListingModel $listing) => $listing->user?->avatar_url),
            Schema\Arr::make('sellerGroups')
                ->description('Visible group/rank labels of the listing owner.')
                ->get(fn (ListingModel $listing) => $this->sellerInfo->groupNames($listing->user)),
            Schema\Boolean::make('sellerVerified')
                ->description('Whether an administrator has verified the seller.')
                ->get(fn (ListingModel $listing) => (bool) $listing->user?->marketplace_verified),
            Schema\Boolean::make('sellerTrusted')
                ->description('Whether an administrator has marked the seller as trusted.')
                ->get(fn (ListingModel $listing) => (bool) $listing->user?->marketplace_trusted),
            Schema\DateTime::make('sellerJoinedAt')
                ->description('When the seller joined the forum.')
                ->get(fn (ListingModel $listing) => $listing->user?->joined_at),
            Schema\DateTime::make('createdAt'),
            Schema\DateTime::make('updatedAt'),
            Schema\Relationship\ToOne::make('user')
                ->description('The user who created the listing.')
                ->type('users')
                ->includable(),
            Schema\Relationship\ToMany::make('files')
                ->description('Files attached to the listing.')
                ->type('files')
                ->includable(),
            Schema\Boolean::make('canUpdate')
                ->get(fn (ListingModel $listing, Context $context) => $context->getActor()->can('update', $listing)),
            Schema\Boolean::make('canDelete')
                ->get(fn (ListingModel $listing, Context $context) => $context->getActor()->can('delete', $listing)),
            Schema\Boolean::make('canPurchase')
                ->get(function (ListingModel $listing, Context $context) {
                    $actor = $context->getActor();

                    if (! $actor->can('purchase', $listing)) {
                        return false;
                    }

                    return ! OrderModel::where('user_id', $actor->id)
                        ->where('listing_id', $listing->id)
                        ->where('status', 'completed')
                        ->exists();
                }),
            Schema\Boolean::make('hasPurchased')
                ->get(function (ListingModel $listing, Context $context) {
                    $actor = $context->getActor();

                    if (! $actor->exists) {
                        return false;
                    }

                    return OrderModel::where('user_id', $actor->id)
                        ->where('listing_id', $listing->id)
                        ->where('status', 'completed')
                        ->exists();
                }),
        ];
    }

    public function sorts(): array
    {
        return [
            SortColumn::make('createdAt')
                ->ascendingAlias('oldest')
                ->descendingAlias('newest'),
            SortColumn::make('price'),
            SortColumn::make('viewCount'),
            SortColumn::make('title'),
        ];
    }

    public function creating(object $model, Context $context): ?object
    {
        // Ownership always comes from the actor, never from the payload.
        $model->user_id = $context->getActor()->id;

        return $model;
    }

    public function saving(object $model, Context $context): ?object
    {
        if (! in_array($model->status, ['draft', 'active', 'archived', 'sold'], true)) {
            $model->status = 'draft';
        }

        if (! in_array($model->type, ['physical', 'digital', 'service', 'subscription'], true)) {
            $model->type = 'digital';
        }

        $model->price = max(0, (float) $model->price);

        return $model;
    }

    public function created(object $model, Context $context): ?object
    {
        if ($model instanceof ListingModel) {
            $this->publisher->publish($model, $context->getActor());
        }

        // Reload database-side defaults so the create response is complete.
        return $model->refresh();
    }

    public function updated(object $model, Context $context): ?object
    {
        if ($model instanceof ListingModel) {
            // A draft listing may be published (made active) after creation;
            // create its discussion once it becomes publicly visible.
            $this->publisher->publish($model, $context->getActor());
        }

        return $model->refresh();
    }

    public function deleting(object $model, Context $context): void
    {
        if (! $model instanceof ListingModel) {
            return;
        }

        $images = FileModel::where('listing_id', $model->id)
            ->where('is_listing_image', true)
            ->get();

        foreach ($images as $image) {
            $this->images->delete($image->path);
            $image->delete();
        }
    }
}
