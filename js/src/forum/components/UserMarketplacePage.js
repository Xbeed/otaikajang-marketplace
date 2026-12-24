import app from 'flarum/forum/app';
import UserPage from 'flarum/forum/components/UserPage';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Placeholder from 'flarum/common/components/Placeholder';
import extractText from 'flarum/common/utils/extractText';
import ListingGrid from './ListingGrid';
import SellerBadges from './SellerBadges';
import {
  apiGet,
  canViewMarketplace,
  extractError,
  indexIncluded,
  parseListing,
} from '../helpers/api';

export default class UserMarketplacePage extends UserPage {
  oninit(vnode) {
    super.oninit(vnode);

    this.listings = [];
    this.loading = true;
    this.error = null;

    this.loadUser(m.route.param('username'));
  }

  show(user) {
    super.show(user);
    this.loadListings(user);
  }

  async loadListings(user) {
    this.listings = [];
    this.error = null;

    if (!canViewMarketplace()) {
      this.loading = false;
      m.redraw();
      return;
    }

    this.loading = true;
    m.redraw();

    try {
      const query = new URLSearchParams();
      query.set('include', 'user,files');
      query.set('sort', '-createdAt');
      query.set('page[limit]', '100');
      query.set('userId', String(user.id()));

      const payload = await apiGet('/listings?' + query.toString());
      const included = indexIncluded(payload);

      this.listings = (payload.data || [])
        .map((resource) => parseListing(resource, included))
        .filter((listing) => listing.status === 'active');
    } catch (error) {
      this.error = error;
    } finally {
      this.loading = false;
      m.redraw();
    }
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
      return (
        <Placeholder
          text={extractError(this.error, 'otaikajang-marketplace.forum.user_marketplace.load_error')}
        />
      );
    }

    const user = this.user;
    const groups = user?.attribute('marketplaceGroups') || [];
    const verified = !!user?.attribute('marketplaceVerified');
    const trusted = !!user?.attribute('marketplaceTrusted');

    return (
      <div className="UserMarketplacePage">
        <div className="UserMarketplacePage-header">
          <div>
            <h2>{app.translator.trans('otaikajang-marketplace.forum.user_marketplace.heading')}</h2>
            <p className="helpText">
              {app.translator.trans('otaikajang-marketplace.forum.user_marketplace.subtitle', {
                username: user?.displayName() || user?.username() || '',
              })}
            </p>
          </div>
          <SellerBadges groups={groups} verified={verified} trusted={trusted} />
        </div>

        {this.listings.length ? (
          <ListingGrid listings={this.listings} showSeller={false} />
        ) : (
          <Placeholder
            text={extractText(app.translator.trans('otaikajang-marketplace.forum.user_marketplace.empty'))}
          />
        )}
      </div>
    );
  }
}
