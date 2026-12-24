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
import extractText from 'flarum/common/utils/extractText';
import ListingGrid from './ListingGrid';
import {
  apiGet,
  apiSend,
  canSubmitListing,
  canViewMarketplace,
  extractError,
  formatBytes,
  formatDate,
  formatPrice,
  indexIncluded,
  parseListing,
  parseOrder,
} from '../helpers/api';

export default class DashboardPage extends Page {
  oninit(vnode) {
    super.oninit(vnode);

    this.listings = [];
    this.orders = [];
    this.loading = !!app.session.user;
    this.loadError = null;
    this.actionError = null;
    this.busyOrderId = null;
    this.downloadingId = null;

    if (app.session.user && canViewMarketplace()) {
      this.loadDashboard();
    } else {
      this.loading = false;
    }
  }

  oncreate(vnode) {
    super.oncreate(vnode);
    app.setTitle(extractText(app.translator.trans('otaikajang-marketplace.forum.dashboard.title')));
  }

  async loadDashboard() {
    const user = app.session.user;

    if (!user) {
      return;
    }

    this.loading = true;
    this.loadError = null;
    m.redraw();

    try {
      const [listingsPayload, ordersPayload] = await Promise.all([
        apiGet('/listings?include=user,files&sort=-createdAt&page[limit]=100'),
        apiGet('/orders?include=listing&sort=-createdAt&page[limit]=100'),
      ]);

      const listingIncluded = indexIncluded(listingsPayload);
      const userId = String(user.id());

      this.listings = (listingsPayload.data || [])
        .map((resource) => parseListing(resource, listingIncluded))
        .filter((listing) => listing.userId === userId);

      const orderIncluded = indexIncluded(ordersPayload);

      this.orders = (ordersPayload.data || []).map((resource) => {
        const order = parseOrder(resource);
        const listingResource = order.listingId ? orderIncluded[`listings:${order.listingId}`] : null;

        order.listingTitle = listingResource?.attributes?.title || null;
        order.downloads = [];

        return order;
      });

      const completed = this.orders.filter((order) => order.status === 'completed');
      const downloadPayloads = await Promise.all(
        completed.map((order) =>
          apiGet(`/marketplace/orders/${encodeURIComponent(order.id)}/downloads`).catch(() => ({ data: [] }))
        )
      );

      completed.forEach((order, index) => {
        order.downloads = (downloadPayloads[index]?.data || []).map((file) => ({
          id: file.id,
          name: file.attributes?.name || '',
          size: file.attributes?.size || 0,
        }));
      });
    } catch (error) {
      this.loadError = error;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async completeSandbox(order) {
    this.busyOrderId = order.id;
    this.actionError = null;
    m.redraw();

    try {
      await apiSend('POST', `/marketplace/orders/${encodeURIComponent(order.id)}/sandbox-complete`, {});
      app.alerts.show(
        { type: 'success' },
        extractText(app.translator.trans('otaikajang-marketplace.forum.dashboard.sandbox_payment_success'))
      );
      await this.loadDashboard();
    } catch (error) {
      this.actionError = extractError(error, 'otaikajang-marketplace.forum.dashboard.sandbox_payment_error');
    } finally {
      this.busyOrderId = null;
      m.redraw();
    }
  }

  async download(file) {
    this.downloadingId = file.id;
    this.actionError = null;
    m.redraw();

    // Open the tab synchronously so popup blockers treat it as part of the click.
    const popup = window.open('', '_blank');

    try {
      const payload = await apiGet(`/marketplace/downloads/${encodeURIComponent(file.id)}`);
      const url = payload?.data?.attributes?.url;

      if (!url) {
        throw new Error('missing_download_url');
      }

      if (popup) {
        popup.opener = null;
        popup.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (error) {
      if (popup) {
        popup.close();
      }

      this.actionError = extractError(error, 'otaikajang-marketplace.forum.dashboard.download_error');
    } finally {
      this.downloadingId = null;
      m.redraw();
    }
  }

  view() {
    return (
      <PageStructure className="MarketplaceDashboardPage" sidebar={this.sidebar.bind(this)}>
        {this.content()}
      </PageStructure>
    );
  }

  sidebar() {
    return <IndexSidebar />;
  }

  orderView(order) {
    const fallbackTitle = extractText(
      app.translator.trans('otaikajang-marketplace.forum.dashboard.order_listing_fallback')
    );

    return (
      <article className="MarketplaceOrder" data-order-id={order.id}>
        <div className="MarketplaceOrder-main">
          <h3 className="MarketplaceOrder-title">
            {order.listingId ? (
              <Link href={app.route('marketplace.listing', { id: order.listingId })}>
                {order.listingTitle || fallbackTitle}
              </Link>
            ) : (
              <span>{order.listingTitle || fallbackTitle}</span>
            )}
          </h3>

          <div className="MarketplaceOrder-meta">
            <span className={`Marketplace-badge Marketplace-badge--${order.status}`}>
              {app.translator.trans(`otaikajang-marketplace.forum.dashboard.order_status_${order.status}`)}
            </span>
            <span>
              {app.translator.trans('otaikajang-marketplace.forum.dashboard.order_amount')}:{' '}
              {formatPrice(order.amount)}
            </span>
            <span>
              {app.translator.trans('otaikajang-marketplace.forum.dashboard.order_method')}:{' '}
              {order.paymentMethod || '—'}
            </span>
            <span>
              {app.translator.trans('otaikajang-marketplace.forum.dashboard.order_date')}:{' '}
              {formatDate(order.createdAt)}
            </span>
          </div>

          {order.status === 'completed' ? (
            <div className="MarketplaceOrder-downloads">
              <strong>{app.translator.trans('otaikajang-marketplace.forum.dashboard.downloads_label')}</strong>
              {order.downloads.length ? (
                <ul className="MarketplaceOrder-downloadList">
                  {order.downloads.map((file) => (
                    <li key={file.id}>
                      <span className="MarketplaceOrder-fileName">
                        <i className="icon fas fa-file" /> {file.name} ({formatBytes(file.size)})
                      </span>
                      <Button
                        className="Button Button--small"
                        loading={this.downloadingId === file.id}
                        disabled={this.downloadingId === file.id}
                        onclick={() => this.download(file)}
                      >
                        {this.downloadingId === file.id
                          ? app.translator.trans('otaikajang-marketplace.forum.dashboard.preparing_download')
                          : app.translator.trans('otaikajang-marketplace.forum.dashboard.download_button')}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="helpText">
                  {app.translator.trans('otaikajang-marketplace.forum.dashboard.no_downloads')}
                </p>
              )}
            </div>
          ) : null}
        </div>

        {order.canSandboxComplete || order.paymentUrl ? (
          <div className="MarketplaceOrder-actions">
            {order.paymentUrl ? (
              <a
                className="Button Button--primary"
                href={order.paymentUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <i className="icon fas fa-credit-card" />{' '}
                {app.translator.trans('otaikajang-marketplace.forum.dashboard.gateway_pay_button')}
              </a>
            ) : null}
            {order.canSandboxComplete ? (
              <Button
                className="Button Button--primary"
                loading={this.busyOrderId === order.id}
                disabled={this.busyOrderId === order.id}
                onclick={() => this.completeSandbox(order)}
              >
                {this.busyOrderId === order.id
                  ? app.translator.trans('otaikajang-marketplace.forum.dashboard.sandbox_paying')
                  : app.translator.trans('otaikajang-marketplace.forum.dashboard.sandbox_pay_button')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </article>
    );
  }

  content() {
    if (!canViewMarketplace()) {
      return (
        <Placeholder
          text={extractText(app.translator.trans('otaikajang-marketplace.forum.index.forbidden'))}
        />
      );
    }

    if (!app.session.user) {
      return (
        <div className="MarketplaceDashboard-guest">
          <Placeholder
            text={extractText(app.translator.trans('otaikajang-marketplace.forum.dashboard.login_required'))}
          />
          <Button
            className="Button Button--primary"
            icon="fas fa-sign-in-alt"
            onclick={() => app.modal.show(() => import('flarum/forum/components/LogInModal'))}
          >
            {app.translator.trans('otaikajang-marketplace.forum.dashboard.login_button')}
          </Button>
        </div>
      );
    }

    if (this.loading) {
      return <LoadingIndicator display="block" />;
    }

    if (this.loadError) {
      return (
        <Placeholder
          text={extractError(this.loadError, 'otaikajang-marketplace.forum.dashboard.load_error')}
        />
      );
    }

    return (
      <div className="MarketplaceDashboard">
        <div className="MarketplaceDashboard-header">
          <div>
            <h1 className="MarketplaceDashboard-title">
              {app.translator.trans('otaikajang-marketplace.forum.dashboard.title')}
            </h1>
            <p className="helpText">
              {app.translator.trans('otaikajang-marketplace.forum.dashboard.subtitle')}
            </p>
          </div>
          {canSubmitListing() ? (
            <LinkButton
              className="Button Button--primary"
              icon="fas fa-plus"
              href={app.route('marketplace.submit')}
            >
              {app.translator.trans('otaikajang-marketplace.forum.dashboard.sell_button')}
            </LinkButton>
          ) : null}
        </div>

        {this.actionError ? (
          <Alert type="error">{this.actionError}</Alert>
        ) : null}

        <section className="MarketplaceDashboard-section">
          <h2>{app.translator.trans('otaikajang-marketplace.forum.dashboard.listings_title')}</h2>
          {this.listings.length ? (
            <ListingGrid listings={this.listings} showSeller={false} />
          ) : (
            <Placeholder
              text={extractText(app.translator.trans('otaikajang-marketplace.forum.dashboard.listings_empty'))}
            />
          )}
        </section>

        <section className="MarketplaceDashboard-section">
          <h2>{app.translator.trans('otaikajang-marketplace.forum.dashboard.orders_title')}</h2>
          {this.orders.length ? (
            <div className="MarketplaceOrders">{this.orders.map((order) => this.orderView(order))}</div>
          ) : (
            <Placeholder
              text={extractText(app.translator.trans('otaikajang-marketplace.forum.dashboard.orders_empty'))}
            />
          )}
        </section>
      </div>
    );
  }
}
