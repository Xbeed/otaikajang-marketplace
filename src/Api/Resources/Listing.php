<?php

namespace Otaikajang\Marketplace\Api\Resources;

use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Illuminate\Database\Eloquent\Builder;
use Otaikajang\Marketplace\Models\Listing as ListingModel;
use Otaikajang\Marketplace\Models\Order as OrderModel;
use Otaikajang\Marketplace\Services\AutoDiscussionPublisher;
use Tobyz\JsonApiServer\Context;

class Listing extends AbstractDatabaseResource
{
    public function __construct(
        protected AutoDiscussionPublisher $publisher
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
}
