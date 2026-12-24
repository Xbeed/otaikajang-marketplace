import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import PageStructure from 'flarum/forum/components/PageStructure';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
import Alert from 'flarum/common/components/Alert';
import Button from 'flarum/common/components/Button';
import Link from 'flarum/common/components/Link';
import LinkButton from 'flarum/common/components/LinkButton';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Placeholder from 'flarum/common/components/Placeholder';
import Select from 'flarum/common/components/Select';
import extractText from 'flarum/common/utils/extractText';
import {
  apiGet,
  apiSend,
  extractError,
  formatBytes,
  canViewMarketplace,
  formatDate,
  formatPrice,
  indexIncluded,
  parseListing,
} from '../helpers/api';
import SellerBadges from './SellerBadges';

export default class ListingDetailPage extends Page {
  oninit(vnode) {
    super.oninit(vnode);

    this.id = m.route.param('id');
    this.listing = null;
    this.files = [];
    this.loading = true;
    this.error = null;
    this.buying = false;
    this.deleting = false;
    this.deleteArmed = false;
    this.actionError = null;
    this.paymentMethod = 'toyyibpay';
    this.activeImageIndex = 0;

    this.loadListing();
  }

  oncreate(vnode) {
    super.oncreate(vnode);
    app.setTitle(
      this.listing?.title || extractText(app.translator.trans('otaikajang-marketplace.forum.index.title'))
    );
  }

  async loadListing() {
    if (!canViewMarketplace()) {
      this.loading = false;
      m.redraw();
      return;
    }

    this.loading = true;
    this.error = null;
    m.redraw();

    try {
      const payload = await apiGet(`/listings/${encodeURIComponent(this.id)}?include=user,files`);
      const included = indexIncluded(payload);

      this.listing = parseListing(payload.data, included);
      this.files = this.listing.attachedFiles;
      this.activeImageIndex = 0;

      app.setTitle(this.listing.title);
    } catch (error) {
      this.error = error;
      this.listing = null;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async purchase() {
    this.buying = true;
    this.actionError = null;
    m.redraw();

    try {
      const response = await apiSend('POST', `/marketplace/listings/${encodeURIComponent(this.listing.id)}/purchase`, {
        paymentMethod: this.paymentMethod,
      });

      app.alerts.show(
        { type: 'success' },
        extractText(
          app.translator.trans(
            this.isProduction()
              ? 'otaikajang-marketplace.forum.listing.purchase_success_production'
              : 'otaikajang-marketplace.forum.listing.purchase_success'
          )
        )
      );

      const redirectUrl = response?.meta?.redirect_url;

      if (redirectUrl && /^https?:\/\//i.test(redirectUrl)) {
        window.location.href = redirectUrl;
      } else if (redirectUrl) {
        m.route.set(redirectUrl);
      } else {
        m.route.set(app.route('marketplace.dashboard'));
      }
    } catch (error) {
      this.actionError = extractError(error, 'otaikajang-marketplace.forum.listing.purchase_error');
    } finally {
      this.buying = false;
      m.redraw();
    }
  }

  async deleteListing() {
    if (!this.deleteArmed) {
      this.deleteArmed = true;
      m.redraw();
      return;
    }

    this.deleting = true;
    this.actionError = null;
    m.redraw();

    try {
      await apiSend('DELETE', `/listings/${encodeURIComponent(this.listing.id)}`);
      app.alerts.show(
        { type: 'success' },
        extractText(app.translator.trans('otaikajang-marketplace.forum.listing.deleted_success'))
      );
      m.route.set(app.route('marketplace'));
    } catch (error) {
      this.actionError = extractError(error, 'otaikajang-marketplace.forum.listing.purchase_error');
    } finally {
      this.deleting = false;
      m.redraw();
    }
  }

  cancelDelete() {
    this.deleteArmed = false;
    m.redraw();
  }

  isOwner() {
    return !!app.session.user && String(this.listing.userId) === String(app.session.user.id());
  }

  isProduction() {
    return app.data.settings?.marketplace_environment === 'production';
  }

  view() {
    return (
      <PageStructure className="MarketplaceListingPage" sidebar={this.sidebar.bind(this)}>
        {this.content()}
      </PageStructure>
    );
  }

  sidebar() {
    return <IndexSidebar />;
  }

  content() {
    if (!canViewMarketplace()) {
      return (
        <Placeholder
          text={extractText(app.translator.trans('otaikajang-marketplace.forum.index.forbidden'))}
        />
      );
    }

    if (this.loading) {
      return <LoadingIndicator display="block" />;
    }

    if (this.error || !this.listing) {
      return (
        <div className="MarketplaceListing-error">
          <Placeholder
            text={extractError(this.error, 'otaikajang-marketplace.forum.listing.load_error')}
          />
          <div className="MarketplaceListing-back">
            <LinkButton className="Button" icon="fas fa-arrow-left" href={app.route('marketplace')}>
              {app.translator.trans('otaikajang-marketplace.forum.listing.back_to_marketplace')}
            </LinkButton>
          </div>
        </div>
      );
    }

    const listing = this.listing;

    return (
      <div className="MarketplaceListing">
        <div className="MarketplaceListing-back">
          <LinkButton className="Button Button--text" icon="fas fa-arrow-left" href={app.route('marketplace')}>
            {app.translator.trans('otaikajang-marketplace.forum.listing.back_to_marketplace')}
          </LinkButton>
        </div>

        <div className="MarketplaceListing-layout">
          <div className="MarketplaceListing-main">
            <div className="MarketplaceListing-header">
              <div className="MarketplaceListing-titleRow">
                <h1 className="MarketplaceListing-title">{listing.title}</h1>
                <div className="Marketplace-card-badges">
                  <span className={`Marketplace-badge Marketplace-badge--${listing.status}`}>
                    {app.translator.trans(`otaikajang-marketplace.forum.index.badge_${listing.status}`)}
                  </span>
                  <span className="Marketplace-badge Marketplace-badge--type">
                    {app.translator.trans(`otaikajang-marketplace.forum.index.type_${listing.type}`)}
                  </span>
                </div>
              </div>

              <div className="MarketplaceListing-meta">
                <span className="MarketplaceListing-price">{formatPrice(listing.price)}</span>
                <span>
                  {app.translator.trans('otaikajang-marketplace.forum.listing.seller_label')}:{' '}
                  <Link href={app.route('user', { username: listing.sellerSlug || listing.sellerName })}>
                    {listing.sellerName || '-'}
                  </Link>
                </span>
                <span>
                  {app.translator.trans('otaikajang-marketplace.forum.listing.listed_label')}:{' '}
                  {formatDate(listing.createdAt)}
                </span>
              </div>
            </div>

            {listing.images.length ? (
              <section className="MarketplaceGallery">
                <div className="MarketplaceGallery-main">
                  <img
                    src={listing.images[this.activeImageIndex]?.url || listing.images[0].url}
                    alt={listing.title}
                  />
                </div>
                {listing.images.length > 1 ? (
                  <div className="MarketplaceGallery-thumbs">
                    {listing.images.map((image, index) => (
                      <button
                        type="button"
                        key={image.id}
                        className={`MarketplaceGallery-thumb ${index === this.activeImageIndex ? 'is-active' : ''}`}
                        onclick={() => {
                          this.activeImageIndex = index;
                          m.redraw();
                        }}
                      >
                        <img src={image.url} alt={`${listing.title} ${index + 1}`} />
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            <section className="MarketplaceListing-section MarketplaceListing-seller">
              <h2>{app.translator.trans('otaikajang-marketplace.forum.listing.seller_title')}</h2>
              <div className="MarketplaceSellerCard">
                {listing.sellerAvatarUrl ? (
                  <img className="MarketplaceSellerCard-avatar" src={listing.sellerAvatarUrl} alt={listing.sellerName || ''} />
                ) : (
                  <span className="MarketplaceSellerCard-avatar MarketplaceSellerCard-avatar--fallback">
                    <i className="fas fa-user" />
                  </span>
                )}
                <div className="MarketplaceSellerCard-info">
                  <Link
                    className="MarketplaceSellerCard-name"
                    href={app.route('user', { username: listing.sellerSlug || listing.sellerName })}
                  >
                    {listing.sellerName || '-'}
                  </Link>
                  <SellerBadges
                    groups={listing.sellerGroups}
                    verified={listing.sellerVerified}
                    trusted={listing.sellerTrusted}
                  />
                  {listing.sellerJoinedAt ? (
                    <span className="MarketplaceSellerCard-since">
                      {app.translator.trans('otaikajang-marketplace.forum.listing.seller_since', {
                        date: formatDate(listing.sellerJoinedAt),
                      })}
                    </span>
                  ) : null}
                  <Link
                    className="MarketplaceSellerCard-listings"
                    href={app.route('user.marketplace', { username: listing.sellerSlug || listing.sellerName })}
                  >
                    {app.translator.trans('otaikajang-marketplace.forum.listing.seller_listings_link')}
                  </Link>
                </div>
              </div>
            </section>

            {this.actionError ? (
              <Alert type="error" dismissible={false}>
                {this.actionError}
              </Alert>
            ) : null}

            <section className="MarketplaceListing-section">
              <h2>{app.translator.trans('otaikajang-marketplace.forum.listing.description_label')}</h2>
              <p className="MarketplaceListing-description">{listing.description || '—'}</p>
            </section>

            <section className="MarketplaceListing-section">
              <h2>{app.translator.trans('otaikajang-marketplace.forum.listing.details_label')}</h2>
              <dl className="MarketplaceListing-details">
                <dt>{app.translator.trans('otaikajang-marketplace.forum.listing.type_label')}</dt>
                <dd>{app.translator.trans(`otaikajang-marketplace.forum.index.type_${listing.type}`)}</dd>
                <dt>{app.translator.trans('otaikajang-marketplace.forum.listing.status_label')}</dt>
                <dd>{app.translator.trans(`otaikajang-marketplace.forum.index.badge_${listing.status}`)}</dd>
              </dl>
            </section>

            <section className="MarketplaceListing-section">
              <h2>{app.translator.trans('otaikajang-marketplace.forum.listing.files_label')}</h2>
              {this.files.length ? (
                <ul className="MarketplaceListing-files">
                  {this.files.map((file) => (
                    <li key={file.id}>
                      <i className="icon fas fa-file" /> {file.name}
                      <span className="MarketplaceListing-fileSize"> ({formatBytes(file.size)})</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="helpText">{app.translator.trans('otaikajang-marketplace.forum.listing.no_files')}</p>
              )}
            </section>
          </div>

          <aside className="MarketplaceListing-aside">
            {this.isOwner() ? (
              <div className="MarketplacePurchase">
                <Alert type="info" dismissible={false}>
                  {app.translator.trans('otaikajang-marketplace.forum.listing.owner_notice')}
                </Alert>
                <div className="MarketplaceListing-ownerActions">
                  {listing.canUpdate ? (
                    <LinkButton
                      className="Button"
                      icon="fas fa-edit"
                      href={app.route('marketplace.listing.edit', { id: listing.id })}
                    >
                      {app.translator.trans('otaikajang-marketplace.forum.listing.edit_button')}
                    </LinkButton>
                  ) : null}
                  {listing.canDelete ? (
                    this.deleteArmed ? (
                      <div className="MarketplaceListing-deleteConfirm">
                        <span>{app.translator.trans('otaikajang-marketplace.forum.listing.delete_confirm')}</span>
                        <Button
                          className="Button Button--danger"
                          loading={this.deleting}
                          disabled={this.deleting}
                          onclick={this.deleteListing.bind(this)}
                        >
                          {this.deleting
                            ? app.translator.trans('otaikajang-marketplace.forum.listing.deleting')
                            : app.translator.trans('otaikajang-marketplace.forum.listing.delete_button')}
                        </Button>
                        <Button className="Button" onclick={this.cancelDelete.bind(this)}>
                          {app.translator.trans('otaikajang-marketplace.forum.form.cancel')}
                        </Button>
                      </div>
                    ) : (
                      <Button className="Button Button--danger" icon="fas fa-trash" onclick={this.deleteListing.bind(this)}>
                        {app.translator.trans('otaikajang-marketplace.forum.listing.delete_button')}
                      </Button>
                    )
                  ) : null}
                </div>
              </div>
            ) : !app.session.user ? (
              <div className="MarketplacePurchase">
                <h2>{app.translator.trans('otaikajang-marketplace.forum.listing.purchase_title')}</h2>
                <Button
                  className="Button Button--primary"
                  icon="fas fa-sign-in-alt"
                  onclick={() => app.modal.show(() => import('flarum/forum/components/LogInModal'))}
                >
                  {app.translator.trans('otaikajang-marketplace.forum.listing.login_to_buy')}
                </Button>
              </div>
            ) : listing.hasPurchased ? (
              <div className="MarketplacePurchase MarketplacePurchase--purchased">
                <Alert type="success" dismissible={false}>
                  {app.translator.trans('otaikajang-marketplace.forum.listing.purchased_notice')}
                </Alert>
                <LinkButton
                  className="Button Button--primary"
                  icon="fas fa-download"
                  href={app.route('marketplace.dashboard')}
                >
                  {app.translator.trans('otaikajang-marketplace.forum.listing.go_to_downloads')}
                </LinkButton>
              </div>
            ) : listing.canPurchase ? (
              <div className="MarketplacePurchase">
                <h2>{app.translator.trans('otaikajang-marketplace.forum.listing.purchase_title')}</h2>
                <p className="MarketplacePurchase-price">{formatPrice(listing.price)}</p>

                {this.actionError ? (
                  <Alert type="error" dismissible={false}>
                    {this.actionError}
                  </Alert>
                ) : null}

                <label className="MarketplacePurchase-label" for="marketplace-payment-method">
                  {app.translator.trans('otaikajang-marketplace.forum.listing.payment_method_label')}
                </label>
                <Select
                  id="marketplace-payment-method"
                  options={
                    this.isProduction()
                      ? {
                          toyyibpay: extractText(
                            app.translator.trans('otaikajang-marketplace.forum.listing.pay_toyyibpay_production')
                          ),
                        }
                      : {
                          toyyibpay: extractText(
                            app.translator.trans('otaikajang-marketplace.forum.listing.pay_toyyibpay')
                          ),
                          chip: extractText(app.translator.trans('otaikajang-marketplace.forum.listing.pay_chip')),
                        }
                  }
                  value={this.paymentMethod}
                  onchange={(value) => {
                    this.paymentMethod = value;
                  }}
                />

                <Button
                  className="Button Button--primary"
                  icon="fas fa-shopping-cart"
                  loading={this.buying}
                  disabled={this.buying}
                  onclick={this.purchase.bind(this)}
                >
                  {this.buying
                    ? app.translator.trans('otaikajang-marketplace.forum.listing.buying')
                    : app.translator.trans('otaikajang-marketplace.forum.listing.buy_button')}
                </Button>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    );
  }
}
