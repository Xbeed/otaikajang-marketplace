import Extend from 'flarum/common/extenders';
import MarketplacePage from './components/MarketplacePage';
import ListingDetailPage from './components/ListingDetailPage';
import ListingFormPage from './components/ListingFormPage';
import DashboardPage from './components/DashboardPage';

export default [
  new Extend.Routes()
    .add('marketplace', '/marketplace', MarketplacePage)
    .add('marketplace.submit', '/marketplace/submit', ListingFormPage)
    .add('marketplace.dashboard', '/marketplace/dashboard', DashboardPage)
    .add('marketplace.listing.edit', '/marketplace/listing/:id/edit', ListingFormPage)
    .add('marketplace.listing', '/marketplace/listing/:id', ListingDetailPage),
];
