import app from 'flarum/admin/app';
import Component from 'flarum/common/Component';
import Alert from 'flarum/common/components/Alert';
import Button from 'flarum/common/components/Button';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Placeholder from 'flarum/common/components/Placeholder';
import extractText from 'flarum/common/utils/extractText';

function apiUrl() {
  return app.forum?.attribute('apiUrl') || '/api';
}

function apiGet(path) {
  return app.request({
    method: 'GET',
    url: apiUrl() + path,
    errorHandler: () => {},
  });
}

function formatPrice(value) {
  const currency = app.forum?.attribute('marketplaceCurrency') || app.data.settings?.marketplace_currency || 'MYR';
  const amount = Number(value);

  return `${currency} ${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
}

function formatDate(value) {
  if (!value) return '';

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

function errorText(error) {
  const detail = error?.response?.errors?.[0]?.detail;

  return typeof detail === 'string' && detail !== ''
    ? detail
    : extractText(app.translator.trans('otaikajang-marketplace.admin.load_error'));
}

export default class MarketplaceAdminDashboard extends Component {
  oninit(vnode) {
    super.oninit(vnode);

    this.loading = true;
    this.error = null;
    this.activeTab = 'overview';
    this.savingEnvironment = false;
    this.environmentError = null;
    this.environmentSaved = false;
    this.selectedEnvironment = this.currentEnvironment();
    this.settingsDraft = {
      marketplace_toyyibpay_user_secret_key: String(app.data.settings?.marketplace_toyyibpay_user_secret_key || ''),
      marketplace_toyyibpay_category_code: String(app.data.settings?.marketplace_toyyibpay_category_code || ''),
      marketplace_toyyibpay_use_dev_gateway: !!app.data.settings?.marketplace_toyyibpay_use_dev_gateway,
      chip_sandbox_mode: !!app.data.settings?.chip_sandbox_mode,
      marketplace_toyyibpay_webhook_secret: String(app.data.settings?.marketplace_toyyibpay_webhook_secret || ''),
      marketplace_chip_webhook_secret: String(app.data.settings?.marketplace_chip_webhook_secret || ''),
      marketplace_currency: String(app.data.settings?.marketplace_currency || 'MYR'),
      marketplace_storage_endpoint: String(app.data.settings?.marketplace_storage_endpoint || ''),
      marketplace_storage_bucket: String(app.data.settings?.marketplace_storage_bucket || ''),
      marketplace_storage_region: String(app.data.settings?.marketplace_storage_region || 'auto'),
      marketplace_storage_access_key: String(app.data.settings?.marketplace_storage_access_key || ''),
      marketplace_storage_secret_key: String(app.data.settings?.marketplace_storage_secret_key || ''),
    };
    this.settingsSaving = false;
    this.settingsSaved = false;
    this.settingsError = null;
    this.tags = [];
    this.autoPost = this.currentAutoPostSettings();
    this.savingAutoPost = false;
    this.autoPostError = null;
    this.autoPostSaved = false;
    this.listings = [];
    this.orders = [];
    this.sellers = [];
    this.sellerSaving = {};
    this.sellerSaved = {};
    this.sellerErrors = {};
    this.stats = {
      listings: 0,
      orders: 0,
      completedOrders: 0,
      revenue: 0,
      activeListings: 0,
      pendingOrders: 0,
      sellerCount: 0,
    };

    this.load();
  }

  async saveSeller(seller) {
    if (this.sellerSaving[seller.id]) {
      return;
    }

    this.sellerSaving = { ...this.sellerSaving, [seller.id]: true };
    this.sellerErrors = { ...this.sellerErrors, [seller.id]: null };
    this.sellerSaved = { ...this.sellerSaved, [seller.id]: false };
    m.redraw();

    try {
      const response = await app.request({
        method: 'POST',
        url: `${apiUrl()}/marketplace/admin/sellers/${encodeURIComponent(seller.id)}`,
        body: {
          verified: !!seller.verified,
          trusted: !!seller.trusted,
        },
        errorHandler: () => {},
      });

      const data = response?.data;

      if (data) {
        seller.verified = !!data.verified;
        seller.trusted = !!data.trusted;
        seller.groups = Array.isArray(data.groups) ? data.groups : seller.groups;
        seller.listingCount = Number(data.listingCount ?? seller.listingCount);
      }

      this.sellerSaved = { ...this.sellerSaved, [seller.id]: true };
    } catch (error) {
      this.sellerErrors = { ...this.sellerErrors, [seller.id]: error };
    } finally {
      this.sellerSaving = { ...this.sellerSaving, [seller.id]: false };
      m.redraw();
    }
  }

  sellerBadgesPanel() {
    return (
      <section className="MarketplaceAdminPanel MarketplaceSellerBadgesPanel">
        <div className="MarketplaceEnvironmentPanel-header">
          <div>
            <h3>{app.translator.trans('otaikajang-marketplace.admin.seller_badges.title')}</h3>
            <p className="helpText">
              {app.translator.trans('otaikajang-marketplace.admin.seller_badges.help')}
            </p>
          </div>
        </div>

        {this.sellers.length ? (
          <div className="MarketplaceSellerBadges-tableWrap">
            <table className="MarketplaceAdminTable MarketplaceSellerBadgesTable">
              <thead>
                <tr>
                  <th>{app.translator.trans('otaikajang-marketplace.admin.seller_badges.username')}</th>
                  <th>{app.translator.trans('otaikajang-marketplace.admin.seller_badges.groups')}</th>
                  <th>{app.translator.trans('otaikajang-marketplace.admin.seller_badges.listings')}</th>
                  <th>{app.translator.trans('otaikajang-marketplace.admin.seller_badges.verified')}</th>
                  <th>{app.translator.trans('otaikajang-marketplace.admin.seller_badges.trusted')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {this.sellers.map((seller) => {
                  const saving = !!this.sellerSaving[seller.id];
                  const saved = !!this.sellerSaved[seller.id];
                  const error = this.sellerErrors[seller.id];

                  return (
                    <tr key={seller.id}>
                      <td>
                        <strong>{seller.displayName || seller.username}</strong>
                        <div className="helpText">@{seller.username}</div>
                      </td>
                      <td>{seller.groups?.length ? seller.groups.join(', ') : '—'}</td>
                      <td>{seller.listingCount ?? 0}</td>
                      <td>
                        <label className="MarketplaceSellerBadges-check">
                          <input
                            type="checkbox"
                            checked={!!seller.verified}
                            disabled={saving}
                            onchange={(event) => {
                              seller.verified = event.target.checked;
                              this.sellerSaved = { ...this.sellerSaved, [seller.id]: false };
                              m.redraw();
                            }}
                          />
                          <span className="MarketplaceSellerBadgeTag MarketplaceSellerBadgeTag--verified">
                            <i className="fas fa-circle-check" />{' '}
                            {app.translator.trans('otaikajang-marketplace.admin.seller_badges.verified')}
                          </span>
                        </label>
                      </td>
                      <td>
                        <label className="MarketplaceSellerBadges-check">
                          <input
                            type="checkbox"
                            checked={!!seller.trusted}
                            disabled={saving}
                            onchange={(event) => {
                              seller.trusted = event.target.checked;
                              this.sellerSaved = { ...this.sellerSaved, [seller.id]: false };
                              m.redraw();
                            }}
                          />
                          <span className="MarketplaceSellerBadgeTag MarketplaceSellerBadgeTag--trusted">
                            <i className="fas fa-handshake-angle" />{' '}
                            {app.translator.trans('otaikajang-marketplace.admin.seller_badges.trusted')}
                          </span>
                        </label>
                      </td>
                      <td>
                        <div className="MarketplaceSellerBadges-actions">
                          <Button
                            type="button"
                            className="Button Button--primary"
                            loading={saving}
                            disabled={saving}
                            onclick={() => this.saveSeller(seller)}
                          >
                            {saving
                              ? app.translator.trans('otaikajang-marketplace.admin.seller_badges.saving')
                              : app.translator.trans('otaikajang-marketplace.admin.seller_badges.save_button')}
                          </Button>
                          {saved && !saving ? (
                            <span className="MarketplaceSellerBadges-saved">
                              {app.translator.trans('otaikajang-marketplace.admin.seller_badges.saved')}
                            </span>
                          ) : null}
                        </div>
                        {error ? (
                          <Alert type="error" dismissible={false}>
                            {errorText(error)}
                          </Alert>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Placeholder
            text={extractText(app.translator.trans('otaikajang-marketplace.admin.seller_badges.no_sellers'))}
          />
        )}
      </section>
    );
  }

  currentEnvironment() {
    return app.data.settings?.marketplace_environment === 'production' ? 'production' : 'sandbox';
  }

  currentAutoPostSettings() {
    return {
      enabled: Boolean(app.data.settings?.marketplace_auto_discussion),
      label: String(app.data.settings?.marketplace_auto_discussion_label ?? 'Marketplace listing'),
      primaryTagId: String(app.data.settings?.marketplace_primary_tag_id ?? ''),
      secondaryTagIds: String(app.data.settings?.marketplace_secondary_tag_ids ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    };
  }

  async saveAutoPost() {
    if (this.savingAutoPost) {
      return;
    }

    if (this.autoPost.enabled && !this.autoPost.primaryTagId) {
      this.autoPostSaved = false;
      this.autoPostError = null;
      m.redraw();

      return;
    }

    this.savingAutoPost = true;
    this.autoPostError = null;
    this.autoPostSaved = false;
    m.redraw();

    const label = String(this.autoPost.label || '').trim();
    const values = {
      marketplace_auto_discussion: !!this.autoPost.enabled,
      marketplace_auto_discussion_label: label,
      marketplace_primary_tag_id: this.autoPost.primaryTagId,
      marketplace_secondary_tag_ids: this.autoPost.secondaryTagIds.join(','),
    };

    try {
      await app.request({
        method: 'POST',
        url: apiUrl() + '/settings',
        body: values,
      });

      Object.assign(app.data.settings, values);
      this.autoPost = { ...this.autoPost, label };
      this.autoPostSaved = true;
    } catch (error) {
      this.autoPostError = error;
    } finally {
      this.savingAutoPost = false;
      m.redraw();
    }
  }

  autoPostPanel() {
    const primaryTags = this.tags.filter((tag) => tag.isPrimary);
    const secondaryTags = this.tags.filter((tag) => !tag.isPrimary);
    const needsPrimaryTag = this.autoPost.enabled && !this.autoPost.primaryTagId;

    return (
      <section className="MarketplaceAdminPanel MarketplaceAutoPostPanel">
        <div className="MarketplaceEnvironmentPanel-header">
          <div>
            <h3>{app.translator.trans('otaikajang-marketplace.admin.auto_post.title')}</h3>
            <p className="helpText">{app.translator.trans('otaikajang-marketplace.admin.auto_post.help')}</p>
          </div>
          <span
            className={`Marketplace-badge Marketplace-badge--${this.autoPost.enabled ? 'active' : 'draft'}`}
          >
            {app.translator.trans(
              `otaikajang-marketplace.admin.auto_post.badge_${this.autoPost.enabled ? 'on' : 'off'}`
            )}
          </span>
        </div>

        <label className="MarketplaceAutoPost-toggle">
          <input
            type="checkbox"
            checked={this.autoPost.enabled}
            onchange={(event) => {
              this.autoPost.enabled = event.target.checked;
              this.autoPostSaved = false;
              this.autoPostError = null;
              m.redraw();
            }}
          />
          <span>{app.translator.trans('otaikajang-marketplace.admin.auto_post.enable_label')}</span>
        </label>

        <div className="MarketplaceAutoPost-fields">
          <div className="Form-group">
            <label for="marketplace-auto-post-label">
              {app.translator.trans('otaikajang-marketplace.admin.auto_post.label_label')}
            </label>
            <input
              id="marketplace-auto-post-label"
              className="FormControl"
              type="text"
              maxlength="60"
              value={this.autoPost.label}
              placeholder={extractText(
                app.translator.trans('otaikajang-marketplace.admin.auto_post.label_placeholder')
              )}
              oninput={(event) => {
                this.autoPost.label = event.target.value;
                this.autoPostSaved = false;
                this.autoPostError = null;
              }}
            />
            <p className="helpText">
              {app.translator.trans('otaikajang-marketplace.admin.auto_post.label_help')}
            </p>
          </div>

          <div className="Form-group">
            <label for="marketplace-primary-tag">
              {app.translator.trans('otaikajang-marketplace.admin.auto_post.primary_tag_label')}
            </label>
            <select
              id="marketplace-primary-tag"
              className="FormControl"
              value={this.autoPost.primaryTagId}
              onchange={(event) => {
                this.autoPost.primaryTagId = event.target.value;
                this.autoPostSaved = false;
                this.autoPostError = null;
                m.redraw();
              }}
            >
              <option value="">{app.translator.trans('otaikajang-marketplace.admin.auto_post.select_tag')}</option>
              {primaryTags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
            <p className="helpText">
              {app.translator.trans('otaikajang-marketplace.admin.auto_post.primary_tag_help')}
            </p>
          </div>

          <div className="Form-group">
            <label>{app.translator.trans('otaikajang-marketplace.admin.auto_post.secondary_tags_label')}</label>
            {secondaryTags.length ? (
              <div className="MarketplaceAutoPost-tagList">
                {secondaryTags.map((tag) => (
                  <label key={tag.id} className="MarketplaceAutoPost-tagOption">
                    <input
                      type="checkbox"
                      checked={this.autoPost.secondaryTagIds.indexOf(tag.id) !== -1}
                      onchange={(event) => {
                        const checked = event.target.checked;
                        const ids = this.autoPost.secondaryTagIds.filter((id) => id !== tag.id);
                        if (checked) ids.push(tag.id);
                        this.autoPost.secondaryTagIds = ids;
                        this.autoPostSaved = false;
                        this.autoPostError = null;
                        m.redraw();
                      }}
                    />
                    <span>{tag.name}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="helpText">
                {app.translator.trans('otaikajang-marketplace.admin.auto_post.no_secondary_tags')}
              </p>
            )}
          </div>

          {needsPrimaryTag ? (
            <Alert type="warning" dismissible={false}>
              {app.translator.trans('otaikajang-marketplace.admin.auto_post.missing_primary_tag')}
            </Alert>
          ) : null}

          <div className="MarketplaceEnvironmentPanel-actions">
            <Button
              type="button"
              className="Button Button--primary"
              loading={this.savingAutoPost}
              disabled={this.savingAutoPost || needsPrimaryTag}
              onclick={() => this.saveAutoPost()}
            >
              {app.translator.trans('otaikajang-marketplace.admin.auto_post.save_button')}
            </Button>
          </div>
        </div>

        {this.autoPostSaved ? (
          <Alert type="success" dismissible={false}>
            {app.translator.trans('otaikajang-marketplace.admin.auto_post.saved')}
          </Alert>
        ) : null}

        {this.autoPostError ? (
          <Alert type="error" dismissible={false}>
            {errorText(this.autoPostError)}
          </Alert>
        ) : null}
      </section>
    );
  }

  hasToyyibPayCredentials() {
    return !!(
      app.data.settings?.marketplace_toyyibpay_user_secret_key &&
      app.data.settings?.marketplace_toyyibpay_category_code
    );
  }

  async saveEnvironment() {
    const environment = this.selectedEnvironment;

    if (environment === this.currentEnvironment()) {
      return;
    }

    this.savingEnvironment = true;
    this.environmentError = null;
    this.environmentSaved = false;
    m.redraw();

    try {
      await app.request({
        method: 'POST',
        url: apiUrl() + '/settings',
        body: { marketplace_environment: environment },
      });

      app.data.settings.marketplace_environment = environment;
      this.environmentSaved = true;
    } catch (error) {
      this.environmentError = error;
    } finally {
      this.savingEnvironment = false;
      m.redraw();
    }
  }

  environmentPanel() {
    const current = this.currentEnvironment();
    const selected = this.selectedEnvironment;
    const changed = selected !== current;

    return (
      <section className="MarketplaceAdminPanel MarketplaceEnvironmentPanel">
        <div className="MarketplaceEnvironmentPanel-header">
          <div>
            <h3>{app.translator.trans('otaikajang-marketplace.admin.environment.title')}</h3>
            <p className="helpText">{app.translator.trans('otaikajang-marketplace.admin.environment.help')}</p>
          </div>
          <span className={`Marketplace-badge Marketplace-badge--${current === 'production' ? 'active' : 'draft'}`}>
            {app.translator.trans(`otaikajang-marketplace.admin.environment.badge_${current}`)}
          </span>
        </div>

        <div className="MarketplaceEnvironmentPanel-options">
          <label className={`MarketplaceEnvironment-option ${selected === 'sandbox' ? 'is-selected' : ''}`}>
            <input
              type="radio"
              name="marketplace-environment"
              value="sandbox"
              checked={selected === 'sandbox'}
              onchange={() => {
                this.selectedEnvironment = 'sandbox';
                this.environmentSaved = false;
                this.environmentError = null;
                m.redraw();
              }}
            />
            <span>
              <strong>{app.translator.trans('otaikajang-marketplace.admin.environment.sandbox_label')}</strong>
              <small>{app.translator.trans('otaikajang-marketplace.admin.environment.sandbox_help')}</small>
            </span>
          </label>

          <label className={`MarketplaceEnvironment-option ${selected === 'production' ? 'is-selected' : ''}`}>
            <input
              type="radio"
              name="marketplace-environment"
              value="production"
              checked={selected === 'production'}
              onchange={() => {
                this.selectedEnvironment = 'production';
                this.environmentSaved = false;
                this.environmentError = null;
                m.redraw();
              }}
            />
            <span>
              <strong>{app.translator.trans('otaikajang-marketplace.admin.environment.production_label')}</strong>
              <small>{app.translator.trans('otaikajang-marketplace.admin.environment.production_help')}</small>
            </span>
          </label>
        </div>

        <div className="MarketplaceEnvironmentPanel-actions">
          <Button
            className="Button Button--primary"
            loading={this.savingEnvironment}
            disabled={this.savingEnvironment || !changed}
            onclick={() => this.saveEnvironment()}
          >
            {app.translator.trans('otaikajang-marketplace.admin.environment.save_button')}
          </Button>
        </div>

        {this.environmentSaved ? (
          <Alert type="success" dismissible={false}>
            {app.translator.trans('otaikajang-marketplace.admin.environment.saved')}
          </Alert>
        ) : null}

        {this.environmentError ? (
          <Alert type="error" dismissible={false}>
            {errorText(this.environmentError)}
          </Alert>
        ) : null}

        {current === 'production' && !this.hasToyyibPayCredentials() ? (
          <Alert type="warning" dismissible={false}>
            {app.translator.trans('otaikajang-marketplace.admin.environment.missing_credentials')}
          </Alert>
        ) : null}
        {this.settingsPanel('payment')}
      </section>
    );
  }

  async saveSettings() {
    if (this.settingsSaving) return;
    this.settingsSaving = true;
    this.settingsSaved = false;
    this.settingsError = null;
    try {
      await app.request({ method: 'POST', url: apiUrl() + '/settings', body: this.settingsDraft });
      Object.assign(app.data.settings, this.settingsDraft);
      this.settingsSaved = true;
    } catch (error) {
      this.settingsError = error;
    } finally {
      this.settingsSaving = false;
      m.redraw();
    }
  }

  settingsPanel(kind) {
    const payment = kind === 'payment';
    const fields = payment
      ? [
          ['marketplace_toyyibpay_user_secret_key', 'ToyyibPay user secret key', 'API user secret key used to create bills and verify callbacks.', 'password'],
          ['marketplace_toyyibpay_category_code', 'ToyyibPay category code', 'Category code belonging to the ToyyibPay account.', 'text'],
          ['marketplace_toyyibpay_webhook_secret', 'ToyyibPay webhook secret', 'HMAC-SHA256 secret used to verify callbacks.', 'password'],
          ['marketplace_chip_webhook_secret', 'CHIP webhook secret', 'HMAC-SHA256 secret used to verify CHIP callbacks.', 'password'],
          ['marketplace_currency', 'Store currency', 'Currency code shown next to listing prices.', 'text'],
        ]
      : [
          ['marketplace_storage_endpoint', 'Endpoint', 'S3-compatible endpoint URL for private storage.', 'text'],
          ['marketplace_storage_bucket', 'Bucket', 'Private S3 or R2 bucket name.', 'text'],
          ['marketplace_storage_region', 'Region', 'Signing region, or auto for Cloudflare R2.', 'text'],
          ['marketplace_storage_access_key', 'Access key ID', 'Access key for the private bucket.', 'text'],
          ['marketplace_storage_secret_key', 'Secret access key', 'Secret key for the private bucket.', 'password'],
        ];

    return (
      <section className="MarketplaceAdminPanel MarketplaceSettingsPanel">
        <div className="MarketplaceEnvironmentPanel-header">
          <div>
            <h3><i className={payment ? 'fas fa-credit-card' : 'fas fa-lock'} /> {payment ? 'Payment Environment settings' : 'Private Storage settings'}</h3>
            <p className="helpText">{payment ? 'Configure gateway credentials and payment-related defaults.' : 'Configure private S3-compatible storage for paid downloads.'}</p>
          </div>
        </div>
        {fields.map(([key, label, help, type]) => (
          <div className="Form-group MarketplaceSettingsPanel-field" key={key}>
            <label for={`marketplace-setting-${key}`}>{label}</label>
            <input id={`marketplace-setting-${key}`} className="FormControl" type={type} value={this.settingsDraft[key]} oninput={(event) => { this.settingsDraft[key] = event.target.value; this.settingsSaved = false; }} />
            <p className="helpText">{help}</p>
          </div>
        ))}
        {payment ? <div className="MarketplaceSettingsPanel-toggle"><label><input type="checkbox" checked={this.settingsDraft.marketplace_toyyibpay_use_dev_gateway} onchange={(event) => { this.settingsDraft.marketplace_toyyibpay_use_dev_gateway = event.target.checked; this.settingsSaved = false; }} /> Use ToyyibPay dev/test gateway</label><label><input type="checkbox" checked={this.settingsDraft.chip_sandbox_mode} onchange={(event) => { this.settingsDraft.chip_sandbox_mode = event.target.checked; this.settingsSaved = false; }} /> CHIP sandbox mode</label></div> : null}
        <div className="MarketplaceEnvironmentPanel-actions"><Button className="Button Button--primary" loading={this.settingsSaving} disabled={this.settingsSaving} onclick={() => this.saveSettings()}>Save settings</Button></div>
        {this.settingsSaved ? <Alert type="success" dismissible={false}>Settings saved.</Alert> : null}
        {this.settingsError ? <Alert type="error" dismissible={false}>{errorText(this.settingsError)}</Alert> : null}
      </section>
    );
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();

    try {
      const [listingsPayload, ordersPayload, tagsPayload, sellersPayload] = await Promise.all([
        apiGet('/listings?include=user&sort=-createdAt&page[limit]=100'),
        apiGet('/orders?include=listing,user&sort=-createdAt&page[limit]=100'),
        apiGet('/tags?page[limit]=100').catch(() => ({ data: [] })),
        apiGet('/marketplace/admin/sellers').catch(() => ({ data: [] })),
      ]);

      this.sellers = (sellersPayload?.data || []).map((seller) => ({
        id: String(seller.id),
        username: seller.username || '',
        displayName: seller.displayName || seller.username || '',
        avatarUrl: seller.avatarUrl || null,
        groups: Array.isArray(seller.groups) ? seller.groups : [],
        verified: !!seller.verified,
        trusted: !!seller.trusted,
        listingCount: Number(seller.listingCount ?? 0),
      }));

      this.tags = (tagsPayload.data || []).map((resource) => ({
        id: String(resource.id),
        name: resource.attributes?.name || `#${resource.id}`,
        isPrimary: !!resource.attributes?.isPrimary,
      }));
      this.autoPost = this.currentAutoPostSettings();

      const listingUsers = {};

      (listingsPayload.included || []).forEach((resource) => {
        if (resource.type === 'users') {
          listingUsers[resource.id] = resource.attributes?.username || null;
        }
      });

      this.listings = (listingsPayload.data || []).map((resource) => {
        const attributes = resource.attributes || {};
        const ownerId = resource.relationships?.user?.data?.id ?? null;

        return {
          id: resource.id,
          title: attributes.title || '',
          status: attributes.status || 'draft',
          price: Number(attributes.price ?? 0),
          ownerName: ownerId ? listingUsers[ownerId] : null,
          createdAt: attributes.createdAt || null,
        };
      });

      const orderIncluded = {};

      (ordersPayload.included || []).forEach((resource) => {
        orderIncluded[`${resource.type}:${resource.id}`] = resource;
      });

      this.orders = (ordersPayload.data || []).map((resource) => {
        const attributes = resource.attributes || {};
        const listingId = resource.relationships?.listing?.data?.id ?? null;
        const userId = resource.relationships?.user?.data?.id ?? null;

        return {
          id: resource.id,
          amount: Number(attributes.amount ?? 0),
          status: attributes.status || 'pending',
          paymentMethod: attributes.paymentMethod || null,
          createdAt: attributes.createdAt || null,
          listingTitle: listingId ? orderIncluded[`listings:${listingId}`]?.attributes?.title || null : null,
          buyerName: userId ? orderIncluded[`users:${userId}`]?.attributes?.username || null : null,
        };
      });

      const completed = this.orders.filter((order) => order.status === 'completed');

      this.stats = {
        listings: listingsPayload.meta?.page?.total ?? this.listings.length,
        orders: ordersPayload.meta?.page?.total ?? this.orders.length,
        completedOrders: completed.length,
        revenue: completed.reduce((sum, order) => sum + order.amount, 0),
        activeListings: this.listings.filter((listing) => listing.status === 'active').length,
        pendingOrders: this.orders.filter((order) => ['pending', 'processing'].includes(order.status)).length,
        sellerCount: this.sellers.length,
      };
    } catch (error) {
      this.error = error;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  tabs() {
    const tabs = [
      ['overview', 'tabs.overview'],
      ['environment', 'tabs.environment'],
      ['auto_post', 'tabs.auto_post'],
      ['storage', 'tabs.storage'],
      ['seller_badges', 'tabs.seller_badges'],
    ];

    return (
      <nav
        className="MarketplaceAdminTabs"
        role="tablist"
        aria-label={extractText(app.translator.trans('otaikajang-marketplace.admin.tabs.label'))}
      >
        {tabs.map(([key, labelKey]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`marketplace-admin-tab-${key}`}
            aria-controls={`marketplace-admin-panel-${key}`}
            aria-selected={this.activeTab === key ? 'true' : 'false'}
            className={`MarketplaceAdminTab${this.activeTab === key ? ' is-active' : ''}`}
            onclick={() => {
              this.activeTab = key;
              m.redraw();
            }}
          >
            {app.translator.trans(`otaikajang-marketplace.admin.${labelKey}`)}
          </button>
        ))}
      </nav>
    );
  }

  tabPanel(key, content) {
    return (
      <div
        id={`marketplace-admin-panel-${key}`}
        className="MarketplaceAdminTabPanel"
        role="tabpanel"
        aria-labelledby={`marketplace-admin-tab-${key}`}
      >
        {content}
      </div>
    );
  }

  overviewPanel() {
    const recentListings = this.listings.slice(0, 8);
    const recentOrders = this.orders.slice(0, 8);

    return (
      <div className="MarketplaceAdminOverview">
        <div className="MarketplaceAdminDashboard-stats">
          <div className="MarketplaceStat" data-stat="listings">
            <span className="MarketplaceStat-value">{this.stats.listings}</span>
            <span className="MarketplaceStat-label">
              {app.translator.trans('otaikajang-marketplace.admin.stats.listings')}
            </span>
          </div>
          <div className="MarketplaceStat" data-stat="orders">
            <span className="MarketplaceStat-value">{this.stats.orders}</span>
            <span className="MarketplaceStat-label">
              {app.translator.trans('otaikajang-marketplace.admin.stats.orders')}
            </span>
          </div>
          <div className="MarketplaceStat" data-stat="completed-orders">
            <span className="MarketplaceStat-value">{this.stats.completedOrders}</span>
            <span className="MarketplaceStat-label">
              {app.translator.trans('otaikajang-marketplace.admin.stats.completed_orders')}
            </span>
          </div>
          <div className="MarketplaceStat" data-stat="revenue">
            <span className="MarketplaceStat-value">{formatPrice(this.stats.revenue)}</span>
            <span className="MarketplaceStat-label">
              {app.translator.trans('otaikajang-marketplace.admin.stats.revenue')}
            </span>
          </div>
          <div className="MarketplaceStat" data-stat="active-listings">
            <span className="MarketplaceStat-value">{this.stats.activeListings}</span>
            <span className="MarketplaceStat-label">Active listings</span>
          </div>
          <div className="MarketplaceStat" data-stat="pending-orders">
            <span className="MarketplaceStat-value">{this.stats.pendingOrders}</span>
            <span className="MarketplaceStat-label">Pending orders</span>
          </div>
          <div className="MarketplaceStat" data-stat="sellers">
            <span className="MarketplaceStat-value">{this.stats.sellerCount}</span>
            <span className="MarketplaceStat-label">Sellers</span>
          </div>
        </div>

        <section className="MarketplaceAdminPanel MarketplaceAdminMonitoring">
          <h3><i className="fas fa-chart-line" /> Admin monitoring</h3>
          <div className="MarketplaceAdminMonitoring-grid">
            <div><i className="fas fa-shield-halved" /> Environment <strong>{this.currentEnvironment() === 'production' ? 'Production' : 'Sandbox'}</strong></div>
            <div><i className="fas fa-comments" /> Auto-post <strong>{this.autoPost.enabled ? 'Enabled' : 'Disabled'}</strong></div>
            <div><i className="fas fa-clock" /> Latest listing <strong>{this.listings[0]?.title || '—'}</strong></div>
            <div><i className="fas fa-receipt" /> Latest order <strong>{this.orders[0]?.listingTitle || '—'}</strong></div>
          </div>
        </section>

        <div className="MarketplaceAdminDashboard-grid">
          <section className="MarketplaceAdminPanel">
            <h3>{app.translator.trans('otaikajang-marketplace.admin.recent_listings')}</h3>
            {recentListings.length ? (
              <table className="MarketplaceAdminTable">
                <thead>
                  <tr>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.title')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.status')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.price')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.owner')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentListings.map((listing) => (
                    <tr key={listing.id}>
                      <td>{listing.title}</td>
                      <td>
                        <span className={`Marketplace-badge Marketplace-badge--${listing.status}`}>
                          {app.translator.trans(`otaikajang-marketplace.admin.badges.listing_${listing.status}`)}
                        </span>
                      </td>
                      <td>{formatPrice(listing.price)}</td>
                      <td>{listing.ownerName || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Placeholder
                text={extractText(app.translator.trans('otaikajang-marketplace.admin.no_listings'))}
              />
            )}
          </section>

          <section className="MarketplaceAdminPanel">
            <h3>{app.translator.trans('otaikajang-marketplace.admin.recent_orders')}</h3>
            {recentOrders.length ? (
              <table className="MarketplaceAdminTable">
                <thead>
                  <tr>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.title')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.status')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.amount')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.method')}</th>
                    <th>{app.translator.trans('otaikajang-marketplace.admin.table.created')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{order.listingTitle || '—'}</td>
                      <td>
                        <span className={`Marketplace-badge Marketplace-badge--${order.status}`}>
                          {app.translator.trans(`otaikajang-marketplace.admin.badges.order_${order.status}`)}
                        </span>
                      </td>
                      <td>{formatPrice(order.amount)}</td>
                      <td>{order.paymentMethod || '—'}</td>
                      <td>{formatDate(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Placeholder text={extractText(app.translator.trans('otaikajang-marketplace.admin.no_orders'))} />
            )}
          </section>
        </div>
      </div>
    );
  }

  view() {
    if (this.loading) {
      return <LoadingIndicator display="block" />;
    }

    if (this.error) {
      return <Placeholder text={errorText(this.error)} />;
    }

    return (
      <div className="MarketplaceAdminDashboard">
        <div className="MarketplaceAdminDashboard-header">
          <h2>{app.translator.trans('otaikajang-marketplace.admin.page_title')}</h2>
          <p className="helpText">{app.translator.trans('otaikajang-marketplace.admin.page_description')}</p>
        </div>

        {this.tabs()}

        {this.activeTab === 'seller_badges'
          ? this.tabPanel('seller_badges', this.sellerBadgesPanel())
          : null}
        {this.activeTab === 'environment'
          ? this.tabPanel('environment', this.environmentPanel())
          : null}
        {this.activeTab === 'auto_post' ? this.tabPanel('auto_post', this.autoPostPanel()) : null}
        {this.activeTab === 'storage' ? this.tabPanel('storage', this.settingsPanel('storage')) : null}
        {this.activeTab === 'overview' ? this.tabPanel('overview', this.overviewPanel()) : null}
      </div>
    );
  }
}
