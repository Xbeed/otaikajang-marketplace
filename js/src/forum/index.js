import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import LinkButton from 'flarum/common/components/LinkButton';
import IndexSidebar from 'flarum/forum/components/IndexSidebar';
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
});
