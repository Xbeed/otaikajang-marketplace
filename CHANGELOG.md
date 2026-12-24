# Changelog

## [1.2.0] - 2026-12-24

### Added
- Listing gallery images: upload up to 5 images per listing (JPG, PNG, WEBP or GIF, max 5 MB each and 8000 px per side) from the create/edit form, with client-side previews, removal, limit feedback, and server-side validation.
- Public listing image storage under `public/assets/marketplace-images`, with automatic file cleanup when images are removed or listings are deleted.
- Listing image API routes (`POST /api/marketplace/listings/{id}/images`, `DELETE /api/marketplace/images/{id}`) with owner/moderator/admin permission checks.
- Seller trust tools: admins can mark sellers as **Verified** and/or **Trusted** from the **Seller badges** panel in the Marketplace admin dashboard.
- Seller group/rank labels and Verified/Trusted badges on listing cards, listing detail seller cards, and the seller profile marketplace page.
- Seller badge, group and listing-count fields exposed on listing and user API resources (`GET /api/marketplace/admin/sellers`, `POST /api/marketplace/admin/sellers/{id}`).
- User profile **Marketplace** sidebar link and `/u/{username}/marketplace` page listing that seller's active listings.
- Listing detail gallery with main image and clickable thumbnails, cover image on marketplace cards, and seller profile link from the seller card.

### Changed
- Replaced item-only wording with inclusive listing wording (e.g. **Create a listing**, **Publish listing**, **What are you listing?**) to cover digital goods, services, subscriptions and physical items.
- Listing API now includes `sellerName`, `sellerSlug`, `sellerAvatarUrl`, `sellerGroups`, `sellerVerified`, `sellerTrusted`, `sellerJoinedAt`, and supports filtering by `userId`.
- File API now exposes `isListingImage` and public image `url`; deleting a file cleans up its stored image.

### Fixed
- Adding images in batches no longer drops selections when a listing already has some images selected (remaining-slot limit was calculated incorrectly).
- Listing deletion now removes associated gallery image files and records.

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
