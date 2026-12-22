import app from 'flarum/admin/app';
import Component from 'flarum/common/Component';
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
    this.listings = [];
    this.orders = [];
    this.stats = {
      listings: 0,
      orders: 0,
      completedOrders: 0,
      revenue: 0,
    };

    this.load();
  }

  async load() {
    this.loading = true;
    this.error = null;
    m.redraw();

    try {
      const [listingsPayload, ordersPayload] = await Promise.all([
        apiGet('/listings?include=user&sort=-createdAt&page[limit]=100'),
        apiGet('/orders?include=listing,user&sort=-createdAt&page[limit]=100'),
      ]);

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
      };
    } catch (error) {
      this.error = error;
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  view() {
    if (this.loading) {
      return <LoadingIndicator display="block" />;
    }

    if (this.error) {
      return <Placeholder text={errorText(this.error)} />;
    }

    const recentListings = this.listings.slice(0, 8);
    const recentOrders = this.orders.slice(0, 8);

    return (
      <div className="MarketplaceAdminDashboard">
        <div className="MarketplaceAdminDashboard-header">
          <h2>{app.translator.trans('otaikajang-marketplace.admin.page_title')}</h2>
          <p className="helpText">{app.translator.trans('otaikajang-marketplace.admin.page_description')}</p>
        </div>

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
        </div>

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
}
