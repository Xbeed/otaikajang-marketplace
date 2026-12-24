<?php

use Flarum\Extend;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Builder;
use Otaikajang\Marketplace\Api\Controllers\AdminSellerUpdateController;
use Otaikajang\Marketplace\Api\Controllers\AdminSellersController;
use Otaikajang\Marketplace\Api\Controllers\DownloadController;
use Otaikajang\Marketplace\Api\Controllers\ListingImageDeleteController;
use Otaikajang\Marketplace\Api\Controllers\ListingImagesController;
use Otaikajang\Marketplace\Api\Controllers\OrderDownloadsController;
use Otaikajang\Marketplace\Api\Controllers\PurchaseController;
use Otaikajang\Marketplace\Api\Controllers\SandboxCompleteController;
use Otaikajang\Marketplace\Api\Controllers\WebhookController;
use Otaikajang\Marketplace\Http\Middleware\NoStoreApiResponses;
use Otaikajang\Marketplace\Models\File;
use Otaikajang\Marketplace\Models\Listing;
use Otaikajang\Marketplace\Models\Order;

return [
    // API Resources (routes are registered automatically from endpoints())
    new Extend\ApiResource(\Otaikajang\Marketplace\Api\Resources\Listing::class),
    new Extend\ApiResource(\Otaikajang\Marketplace\Api\Resources\Order::class),
    new Extend\ApiResource(\Otaikajang\Marketplace\Api\Resources\File::class),

    (new Extend\ApiResource(\Flarum\Api\Resource\ForumResource::class))
        ->fields(fn () => [
            \Flarum\Api\Schema\Boolean::make('canViewMarketplace')
                ->get(fn ($model, \Tobyz\JsonApiServer\Context $context) => $context->getActor()->hasPermission('marketplace.viewMarketplace')),
            \Flarum\Api\Schema\Boolean::make('canSubmitListing')
                ->get(fn ($model, \Tobyz\JsonApiServer\Context $context) => $context->getActor()->can('create', new \Otaikajang\Marketplace\Models\Listing())),
            \Flarum\Api\Schema\Boolean::make('canEditOthersListings')
                ->get(fn ($model, \Tobyz\JsonApiServer\Context $context) => $context->getActor()->hasPermission('marketplace.editOthersListings')),
        ]),

    (new Extend\ApiResource(\Flarum\Api\Resource\UserResource::class))
        ->fields(fn () => [
            \Flarum\Api\Schema\Boolean::make('marketplaceVerified')
                ->description('Whether an administrator has verified this seller.')
                ->get(fn ($user) => (bool) $user->marketplace_verified),
            \Flarum\Api\Schema\Boolean::make('marketplaceTrusted')
                ->description('Whether an administrator has marked this seller as trusted.')
                ->get(fn ($user) => (bool) $user->marketplace_trusted),
            \Flarum\Api\Schema\Arr::make('marketplaceGroups')
                ->description('Visible group/rank labels for this seller.')
                ->get(fn ($user) => app(\Otaikajang\Marketplace\Services\SellerInfo::class)->groupNames($user)),
        ]),

    // Policies
    (new Extend\Policy())
        ->globalPolicy(\Otaikajang\Marketplace\Access\MarketplaceGlobalPolicy::class)
        ->modelPolicy(Listing::class, \Otaikajang\Marketplace\Access\ListingPolicy::class)
        ->modelPolicy(Order::class, \Otaikajang\Marketplace\Access\OrderPolicy::class)
        ->modelPolicy(File::class, \Otaikajang\Marketplace\Access\FilePolicy::class),

    // Visibility scoping: used by $query->whereVisibleTo($actor)
    (new Extend\ModelVisibility(Listing::class))
        ->scope(function (User $actor, Builder $query): void {
            if (! $actor->hasPermission('marketplace.viewMarketplace')) {
                $query->whereRaw('1 = 0');

                return;
            }

            if ($actor->isAdmin() || $actor->hasPermission('marketplace.editOthersListings')) {
                return;
            }

            // Active listings are public; owners also see their own drafts.
            $query->where(function (Builder $q) use ($actor) {
                $q->where('status', 'active');

                if (! $actor->isGuest()) {
                    $q->orWhere('user_id', $actor->id);
                }
            });
        }),

    (new Extend\ModelVisibility(Order::class))
        ->scope(function (User $actor, Builder $query): void {
            if ($actor->isAdmin()) {
                return;
            }

            // Guests have no orders; buyers only see their own.
            if ($actor->isGuest()) {
                $query->whereRaw('1 = 0');

                return;
            }

            $query->where('user_id', $actor->id);
        }),

    (new Extend\ModelVisibility(File::class))
        ->scope(function (User $actor, Builder $query): void {
            if ($actor->isAdmin()) {
                return;
            }

            // Files are as visible as the listing they belong to.
            $query->whereIn('listing_id', Listing::whereVisibleTo($actor)->select('id'));
        }),

    // Custom marketplace API routes
    (new Extend\Routes('api'))
        ->post('/marketplace/listings/{id}/purchase', 'marketplace.purchase', PurchaseController::class)
        ->post('/marketplace/webhooks/{method}', 'marketplace.webhook', WebhookController::class)
        ->post('/marketplace/orders/{id}/sandbox-complete', 'marketplace.sandbox-complete', SandboxCompleteController::class)
        ->get('/marketplace/orders/{id}/downloads', 'marketplace.order-downloads', OrderDownloadsController::class)
        ->get('/marketplace/downloads/{id}', 'marketplace.download', DownloadController::class)
        ->post('/marketplace/listings/{id}/images', 'marketplace.listing.images.store', ListingImagesController::class)
        ->delete('/marketplace/images/{id}', 'marketplace.images.delete', ListingImageDeleteController::class)
        ->get('/marketplace/admin/sellers', 'marketplace.admin.sellers', AdminSellersController::class)
        ->post('/marketplace/admin/sellers/{id}', 'marketplace.admin.sellers.update', AdminSellerUpdateController::class),

    // Webhooks authenticate with an HMAC signature, not a browser session.
    (new Extend\Csrf())
        ->exemptRoute('marketplace.webhook'),

    // Never let Cloudflare/browsers cache actor-specific API responses.
    (new Extend\Middleware('api'))
        ->insertBefore('flarum.api.error_handler', NoStoreApiResponses::class),

    // Frontend
    (new Extend\Frontend('forum'))
        ->js(__DIR__.'/js/dist/forum.js')
        ->css(__DIR__.'/less/forum.less')
        ->route('/marketplace', 'marketplace')
        ->route('/marketplace/listing/{id}', 'marketplace.listing')
        ->route('/marketplace/listing/{id}/edit', 'marketplace.listing.edit')
        ->route('/marketplace/submit', 'marketplace.submit')
        ->route('/forum/discussion/new', 'marketplace.discussion')
        ->route('/marketplace/dashboard', 'marketplace.dashboard'),

    (new Extend\Frontend('admin'))
        ->js(__DIR__.'/js/dist/admin.js')
        ->css(__DIR__.'/less/admin.less'),

    // Locales
    new Extend\Locales(__DIR__.'/locale'),

    // Settings
    (new Extend\Settings())
        ->default('marketplace_currency', 'MYR')
        ->default('marketplace_environment', 'sandbox')
        ->default('marketplace_auto_discussion', false)
        ->default('marketplace_auto_discussion_label', 'Marketplace listing')
        ->default('marketplace_primary_tag_id', '')
        ->default('marketplace_secondary_tag_ids', '')
        ->default('toyyibpay_sandbox_mode', true)
        ->default('chip_sandbox_mode', true)
        ->default('marketplace_toyyibpay_user_secret_key', '')
        ->default('marketplace_toyyibpay_category_code', '')
        ->default('marketplace_toyyibpay_use_dev_gateway', false)
        ->default('marketplace_toyyibpay_webhook_secret', '')
        ->default('marketplace_chip_webhook_secret', '')
        ->default('marketplace_storage_endpoint', '')
        ->default('marketplace_storage_bucket', '')
        ->default('marketplace_storage_region', 'auto')
        ->default('marketplace_storage_access_key', '')
        ->default('marketplace_storage_secret_key', '')
        ->serializeToForum('marketplaceCurrency', 'marketplace_currency')
        ->serializeToForum('marketplaceEnvironment', 'marketplace_environment')
        ->serializeToForum('marketplaceToyyibpaySandbox', 'toyyibpay_sandbox_mode', function ($value) {
            return filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true;
        })
        ->serializeToForum('marketplaceChipSandbox', 'chip_sandbox_mode', function ($value) {
            return filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true;
        })
        ->serializeToForum('marketplaceTag', 'marketplace_tag', function ($value) {
            return $value;
        }),
];
