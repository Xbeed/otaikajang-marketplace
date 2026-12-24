import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import LinkButton from 'flarum/common/components/LinkButton';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
import UserPage from 'flarum/forum/components/UserPage';
import { canViewMarketplace } from './helpers/api';

export { default as extend } from './extend';

app.initializers.add('otaikajang-marketplace', () => {
  extend(IndexSidebar.prototype, 'navItems', function (items) {
    if (!canViewMarketplace()) {
      return;
    }

    items.add(
      'marketplace',
      <LinkButton href={app.route('marketplace')} icon="fas fa-store">
        {app.translator.trans('otaikajang-marketplace.forum.nav.marketplace_link')}
      </LinkButton>,
      50
    );
  });

  extend(UserPage.prototype, 'navItems', function (items) {
    if (!canViewMarketplace() || !this.user) {
      return;
    }

    items.add(
      'marketplace',
      <LinkButton
        href={app.route('user.marketplace', { username: this.user.slug() })}
        icon="fas fa-store"
      >
        {app.translator.trans('otaikajang-marketplace.forum.user_marketplace.nav_link')}
      </LinkButton>,
      80
    );
  });
});
