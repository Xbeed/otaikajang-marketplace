import app from 'flarum/forum/app';
import Page from 'flarum/common/components/Page';
import PageStructure from 'flarum/forum/components/PageStructure';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
import LinkButton from 'flarum/common/components/LinkButton';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Placeholder from 'flarum/common/components/Placeholder';
import extractText from 'flarum/common/utils/extractText';
import ListingGrid from './ListingGrid';
import { apiGet, canSubmitListing, canViewMarketplace, extractError, indexIncluded, parseListing } from '../helpers/api';

export default class MarketplacePage extends Page {
  oninit(vnode) {
    super.oninit(vnode);

    const requestedPage = parseInt(m.route.param('page') || '1', 10);

    this.page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    this.limit = 12;
    this.listings = [];
    this.total = null;
    this.loading = true;
    this.error = null;

    if (canViewMarketplace()) {
      this.loadListings();
    } else {
      this.loading = false;
    }
  }

  oncreate(vnode) {
    super.oncreate(vnode);
    app.setTitle(extractText(app.translator.trans('otaikajang-marketplace.forum.index.title')));
  }

  async loadListings() {
    this.loading = true;
    this.error = null;
    m.redraw();

    try {
      const query = new URLSearchParams();
      query.set('include', 'user,files');
      query.set('sort', '-createdAt');
      query.set('page[limit]', String(this.limit));
      query.set('page[number]', String(this.page));

      const payload = await apiGet('/listings?' + query.toString());
      const included = indexIncluded(payload);

      this.listings = (payload.data || []).map((resource) => parseListing(resource, included));
      this.total = payload.meta?.page?.total ?? null;
    } catch (error) {
      this.error = error;
      this.listings = [];
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  pageCount() {
    if (this.total !== null) {
      return Math.max(1, Math.ceil(this.total / this.limit));
    }

    return Math.max(this.page, this.listings.length === this.limit ? this.page + 1 : this.page);
  }

  hasNext() {
    if (this.total !== null) {
      return this.page * this.limit < this.total;
    }

    return this.listings.length === this.limit;
  }

  view() {
    return (
      <PageStructure className="MarketplacePage" hero={this.hero.bind(this)} sidebar={this.sidebar.bind(this)}>
        {this.content()}
      </PageStructure>
    );
  }

  hero() {
    return (
      <div className="MarketplaceHero">
        <div className="container">
          <h1 className="MarketplaceHero-title">{app.translator.trans('otaikajang-marketplace.forum.index.title')}</h1>
          <p className="MarketplaceHero-subtitle">{app.translator.trans('otaikajang-marketplace.forum.index.subtitle')}</p>
          {app.session.user && canViewMarketplace() ? (
            <div className="MarketplaceHero-actions">
              {canSubmitListing() ? (
                <LinkButton className="Button Button--primary" icon="fas fa-plus" href={app.route('marketplace.submit')}>
                  {app.translator.trans('otaikajang-marketplace.forum.index.sell_button')}
                </LinkButton>
              ) : null}
              <LinkButton className="Button" icon="fas fa-gauge" href={app.route('marketplace.dashboard')}>
                {app.translator.trans('otaikajang-marketplace.forum.index.dashboard_button')}
              </LinkButton>
            </div>
          ) : null}
        </div>
      </div>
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

    if (this.error) {
      return <Placeholder text={extractError(this.error, 'otaikajang-marketplace.forum.index.load_error')} />;
    }

    return (
      <ListingGrid
        listings={this.listings}
        page={this.page}
        pageCount={this.pageCount()}
        hasNext={this.hasNext()}
        showPagination={true}
      />
    );
  }
}
