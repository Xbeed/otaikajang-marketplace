import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';
import Link from 'flarum/common/components/Link';
import LinkButton from 'flarum/common/components/LinkButton';
import Placeholder from 'flarum/common/components/Placeholder';
import SellerBadges from './SellerBadges';
import { formatPrice } from '../helpers/api';

export default class ListingGrid extends Component {
  view() {
    const { listings = [], page = 1, pageCount = 1, hasNext = false, showPagination = false, showSeller = true } = this.attrs;

    if (!listings.length) {
      return <Placeholder text={app.translator.trans('otaikajang-marketplace.forum.index.empty')} />;
    }

    return (
      <div className="MarketplaceGrid">
        <div className="Marketplace-grid">
          {listings.map((listing) => (
            <article className="Marketplace-card" data-listing-id={listing.id}>
              {listing.images?.length ? (
                <div className="Marketplace-card-image">
                  <img src={listing.images[0].url} alt={listing.title} loading="lazy" />
                </div>
              ) : null}

              <div className="Marketplace-card-badges">
                <span className={`Marketplace-badge Marketplace-badge--${listing.status}`}>
                  {app.translator.trans(`otaikajang-marketplace.forum.index.badge_${listing.status}`)}
                </span>
                <span className="Marketplace-badge Marketplace-badge--type">
                  {app.translator.trans(`otaikajang-marketplace.forum.index.type_${listing.type}`)}
                </span>
              </div>

              <h3 className="Marketplace-card-title">
                <Link href={app.route('marketplace.listing', { id: listing.id })}>{listing.title}</Link>
              </h3>

              <p className="Marketplace-card-description">{listing.description || '—'}</p>

              <div className="Marketplace-card-meta">
                <span className="Marketplace-card-price">{formatPrice(listing.price)}</span>
                {showSeller ? (
                  <div className="Marketplace-card-sellerBlock">
                    <span className="Marketplace-card-seller">
                      {app.translator.trans('otaikajang-marketplace.forum.index.listing_by', {
                        username: listing.sellerName || '-',
                      })}
                    </span>
                    <SellerBadges
                      groups={listing.sellerGroups}
                      verified={listing.sellerVerified}
                      trusted={listing.sellerTrusted}
                    />
                  </div>
                ) : null}
              </div>

              <div className="Marketplace-card-actions">
                <LinkButton className="Button Marketplace-card-open" href={app.route('marketplace.listing', { id: listing.id })}>
                  {app.translator.trans('otaikajang-marketplace.forum.index.view_button')}
                </LinkButton>
                {listing.canUpdate ? (
                  <LinkButton
                    className="Button"
                    icon="fas fa-edit"
                    href={app.route('marketplace.listing.edit', { id: listing.id })}
                  >
                    {app.translator.trans('otaikajang-marketplace.forum.listing.edit_button')}
                  </LinkButton>
                ) : null}
              </div>
            </article>
          ))}
        </div>

        {showPagination ? (
          <nav className="MarketplacePagination" aria-label={app.translator.trans('otaikajang-marketplace.forum.index.title')}>
            {page > 1 ? (
              <LinkButton className="Button" icon="fas fa-chevron-left" href={app.route('marketplace', { page: page - 1 })}>
                {app.translator.trans('otaikajang-marketplace.forum.index.previous')}
              </LinkButton>
            ) : null}

            <span className="MarketplacePagination-summary">
              {app.translator.trans('otaikajang-marketplace.forum.index.page_summary', { page, total: pageCount })}
            </span>

            {hasNext ? (
              <LinkButton
                className="Button"
                icon="fas fa-chevron-right"
                href={app.route('marketplace', { page: page + 1 })}
              >
                {app.translator.trans('otaikajang-marketplace.forum.index.next')}
              </LinkButton>
            ) : null}
          </nav>
        ) : null}
      </div>
    );
  }
}
