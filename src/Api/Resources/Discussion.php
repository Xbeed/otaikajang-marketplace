<?php

namespace Otaikajang\Marketplace\Api\Resources;

use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Illuminate\Database\Eloquent\Builder;
use Otaikajang\Marketplace\Models\Listing as ListingModel;
use Otaikajang\Marketplace\Models\Order as OrderModel;
use Tobyz\JsonApiServer\Context;

class Discussion extends AbstractDatabaseResource
{
    public function type(): string
    {
        return 'discussions';
    }

    public function model(): string
    {
        return \Otaikajang\Marketplace\Models\Discussion::class;
    }

    public function fields(): array
    {
        return [
            Schema\Str::make('title')
                ->description('Title of the discussion.')
                ->requiredOnCreate()
                ->writable(),
            Schema\Text::make('description')
                ->description('Description of the discussion.')
                ->nullable()
                ->writable(),
            Schema\Number::make('price')
                ->description('Price or cost of the listing discussed.')
                ->writable(),
            Schema\Str::make('status')
                ->description('Lifecycle status: draft, active, archived or sold.')
                ->nullable()
                ->writable(),
            Schema\Str::make('type')
                ->description('Whether the item is physical, digital, service or subscription.')
                ->nullable()
                ->writable(),
            Schema\Integer::make('viewCount'),
            Schema\DateTime::make('createdAt'),
            Schema\DateTime::make('updatedAt'),
            Schema\Relationship\ToOne::make('user')
                ->description('The user who started the discussion.')
                ->type('users')
                ->includable(),
        ];
    }

    public function endpoints(): array
    {
        return [];
    }

    public function sorts(): array
    {
        return [
            SortColumn::make('createdAt')
                ->ascendingAlias('oldest')
                ->descendingAlias('newest'),
            SortColumn::make('title'),
        ];
    }

    public function creating(object $model, Context $context): ?object
    {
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
        return $model->refresh();
    }
}
