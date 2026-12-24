import app from 'flarum/forum/app';
import Component from 'flarum/common/Component';

export default class SellerBadges extends Component {
  view() {
    const { verified = false, trusted = false } = this.attrs;
    const groups = Array.isArray(this.attrs.groups) ? this.attrs.groups : [];

    if (!verified && !trusted && !groups.length) {
      return null;
    }

    return (
      <span className="MarketplaceSellerBadges">
        {verified ? (
          <span className="Marketplace-sellerBadge Marketplace-sellerBadge--verified">
            <i className="fas fa-circle-check" />{' '}
            {app.translator.trans('otaikajang-marketplace.forum.listing.verified_badge')}
          </span>
        ) : null}
        {trusted ? (
          <span className="Marketplace-sellerBadge Marketplace-sellerBadge--trusted">
            <i className="fas fa-handshake-angle" />{' '}
            {app.translator.trans('otaikajang-marketplace.forum.listing.trusted_badge')}
          </span>
        ) : null}
        {groups.map((group, index) => (
          <span key={`${group}-${index}`} className="Marketplace-sellerBadge Marketplace-sellerBadge--group">
            <i className="fas fa-user-tag" /> {group}
          </span>
        ))}
      </span>
    );
  }
}
