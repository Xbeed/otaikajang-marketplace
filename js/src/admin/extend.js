import Extend from 'flarum/common/extenders';
import app from 'flarum/admin/app';
import MarketplaceDashboardPage from './components/MarketplaceDashboardPage';

export default [
  new Extend.Admin()
    .page(MarketplaceDashboardPage)
    .permission(
      () => ({
        icon: 'fas fa-store',
        label: app.translator.trans('otaikajang-marketplace.admin.permissions.view_marketplace'),
        permission: 'marketplace.viewMarketplace',
      }),
      'view',
      50
    )
    .permission(
      () => ({
        icon: 'fas fa-plus-circle',
        label: app.translator.trans('otaikajang-marketplace.admin.permissions.submit_listing'),
        permission: 'marketplace.submitListing',
      }),
      'start',
      50
    )
    .permission(
      () => ({
        icon: 'fas fa-user-edit',
        label: app.translator.trans('otaikajang-marketplace.admin.permissions.edit_others_listings'),
        permission: 'marketplace.editOthersListings',
      }),
      'moderate',
      50
    )
    .section(
      () => ({
        id: 'marketplace-payments',
        icon: 'fas fa-credit-card',
        label: app.translator.trans('otaikajang-marketplace.admin.sections.payments'),
      }),
      20
    )
    .section(
      () => ({
        id: 'marketplace-storage',
        icon: 'fas fa-lock',
        label: app.translator.trans('otaikajang-marketplace.admin.sections.storage'),
      }),
      10
    )
    .setting(
      () => ({
        setting: 'marketplace_toyyibpay_user_secret_key',
        type: 'password',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_secret_key_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_secret_key_help'),
      }),
      55
    )
    .setting(
      () => ({
        setting: 'marketplace_toyyibpay_category_code',
        type: 'text',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_category_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_category_help'),
      }),
      50
    )
    .setting(
      () => ({
        setting: 'marketplace_toyyibpay_use_dev_gateway',
        type: 'bool',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_dev_gateway_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_dev_gateway_help'),
      }),
      45
    )
    .setting(
      () => ({
        setting: 'chip_sandbox_mode',
        type: 'bool',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.chip_sandbox_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.chip_sandbox_help'),
      }),
      40
    )
    .setting(
      () => ({
        setting: 'marketplace_toyyibpay_webhook_secret',
        type: 'password',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_secret_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.toyyibpay_secret_help'),
      }),
      30
    )
    .setting(
      () => ({
        setting: 'marketplace_chip_webhook_secret',
        type: 'password',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.chip_secret_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.chip_secret_help'),
      }),
      20
    )
    .setting(
      () => ({
        setting: 'marketplace_currency',
        type: 'text',
        section: 'marketplace-payments',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.currency_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.currency_help'),
      }),
      10
    )
    .setting(
      () => ({
        setting: 'marketplace_storage_endpoint',
        type: 'text',
        section: 'marketplace-storage',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.storage_endpoint_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.storage_endpoint_help'),
      }),
      50
    )
    .setting(
      () => ({
        setting: 'marketplace_storage_bucket',
        type: 'text',
        section: 'marketplace-storage',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.storage_bucket_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.storage_bucket_help'),
      }),
      40
    )
    .setting(
      () => ({
        setting: 'marketplace_storage_region',
        type: 'text',
        section: 'marketplace-storage',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.storage_region_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.storage_region_help'),
      }),
      30
    )
    .setting(
      () => ({
        setting: 'marketplace_storage_access_key',
        type: 'text',
        section: 'marketplace-storage',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.storage_access_key_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.storage_access_key_help'),
      }),
      20
    )
    .setting(
      () => ({
        setting: 'marketplace_storage_secret_key',
        type: 'password',
        section: 'marketplace-storage',
        label: app.translator.trans('otaikajang-marketplace.admin.settings.storage_secret_key_label'),
        help: app.translator.trans('otaikajang-marketplace.admin.settings.storage_secret_key_help'),
      }),
      10
    ),
];
