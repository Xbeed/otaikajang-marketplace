# Changelog

## [1.1.0] - 2026-12-23

### Added
- Auto-post new marketplace listings as Flarum discussions.
  - Admin panel to enable auto-posting, choose a primary tag and select secondary tags.
  - First post includes listing description, price, type and a link back to the listing.
  - Configured tags are applied to the generated discussion; `listings.discussion_id` is exposed as `discussionId` in the API.
- Marketplace permissions registered in the Flarum permission grid:
  - `marketplace.viewMarketplace` (default: Guest, Member, Mod, Admin)
  - `marketplace.submitListing` (default: Member, Mod, Admin)
  - `marketplace.editOthersListings` (default: Mod, Admin)
- Forum permission helpers and UI gating for nav links, submit/edit buttons and dashboard actions.

### Fixed
- Legacy marketplace discussions migration now uses a UUID `listing_id` so the foreign key matches `marketplace_listings.id`.
- Auto-created discussions now set `first_post_id`, `last_post_id` and post timestamps correctly.

## [1.0.0] - 2026-12-22

### Added
- Initial marketplace extension: listings, orders, ToyyibPay production gateway with admin environment toggle, private file storage, and Flarum discussions integration.
