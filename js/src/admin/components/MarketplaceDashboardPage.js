import ExtensionPage from 'flarum/admin/components/ExtensionPage';
import MarketplaceAdminDashboard from './MarketplaceAdminDashboard';

export default class MarketplaceDashboardPage extends ExtensionPage {
  content(vnode) {
    return (
      <div className="MarketplaceDashboardPage-content">
        <div className="container">
          <MarketplaceAdminDashboard />
        </div>
        <div className="ExtensionPage-settings">
          <div className="container">{this.settingsForm(null)}</div>
        </div>
      </div>
    );
  }
}
