<?php

namespace Otaikajang\Marketplace\Api\Resources;

use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Flarum\Settings\SettingsRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Otaikajang\Marketplace\Models\Order as OrderModel;
use Otaikajang\Marketplace\Payments\PaymentManager;
use Otaikajang\Marketplace\Payments\ToyyibPay;
use Otaikajang\Marketplace\Payments\Webhooks;
use Tobyz\JsonApiServer\Context;

class Order extends AbstractDatabaseResource
{
    public function __construct(
        protected SettingsRepositoryInterface $settings
    ) {
    }

    public function type(): string
    {
        return 'orders';
    }

    public function model(): string
    {
        return OrderModel::class;
    }

    public function scope(Builder $query, Context $context): void
    {
        $query->whereVisibleTo($context->getActor());
    }

    public function endpoints(): array
    {
        return [
            Endpoint\Index::make()->authenticated(),
            Endpoint\Show::make()->authenticated(),
            Endpoint\Update::make()->authenticated()->can('update'),
            Endpoint\Delete::make()->authenticated()->can('delete'),
        ];
    }

    public function fields(): array
    {
        return [
            Schema\Number::make('amount')
                ->description('Order amount.'),
            Schema\Str::make('status')
                ->description('Order status: pending, processing, completed, cancelled or refunded.')
                ->writable(),
            Schema\Str::make('paymentMethod')
                ->description('Payment provider used for this order.'),
            Schema\Str::make('transactionId')
                ->description('Payment provider transaction reference.'),
            Schema\DateTime::make('createdAt'),
            Schema\DateTime::make('updatedAt'),
            Schema\Relationship\ToOne::make('user')
                ->description('The buyer.')
                ->type('users')
                ->includable(),
            Schema\Relationship\ToOne::make('listing')
                ->description('The purchased listing.')
                ->type('listings')
                ->includable(),
            Schema\Str::make('paymentUrl')
                ->get(function (OrderModel $order, Context $context) {
                    $actor = $context->getActor();

                    if (! $actor->exists || (! $actor->isAdmin() && (int) $actor->id !== (int) $order->user_id)) {
                        return null;
                    }

                    if (! in_array($order->status, ['pending', 'processing'], true)) {
                        return null;
                    }

                    if (strtolower((string) $order->payment_method) !== 'toyyibpay') {
                        return null;
                    }

                    if (Webhooks::environment($this->settings) !== 'production') {
                        return null;
                    }

                    $billCode = (string) $order->transaction_id;

                    if ($billCode === '' || ! preg_match('/^[A-Za-z0-9_-]+$/', $billCode)) {
                        return null;
                    }

                    return ToyyibPay::baseUrl($this->settings).'/'.$billCode;
                }),
            Schema\Boolean::make('canSandboxComplete')
                ->get(function (OrderModel $order, Context $context) {
                    $actor = $context->getActor();

                    if (! $actor->exists || (! $actor->isAdmin() && (int) $actor->id !== (int) $order->user_id)) {
                        return false;
                    }

                    if (! in_array($order->status, ['pending', 'processing'], true)) {
                        return false;
                    }

                    $method = strtolower((string) $order->payment_method);

                    return PaymentManager::supports($method) && Webhooks::sandboxEnabled($method, $this->settings);
                }),
        ];
    }

    public function sorts(): array
    {
        return [
            SortColumn::make('createdAt')
                ->ascendingAlias('oldest')
                ->descendingAlias('newest'),
            SortColumn::make('amount'),
            SortColumn::make('status'),
        ];
    }

    public function saving(object $model, Context $context): ?object
    {
        if (! in_array($model->status, ['pending', 'processing', 'completed', 'cancelled', 'refunded'], true)) {
            // Revert an invalid status instead of failing the SQL enum check.
            $model->status = $model->getOriginal('status');
        }

        return $model;
    }
}
