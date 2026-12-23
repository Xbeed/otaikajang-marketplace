# Otaikajang Marketplace

A marketplace extension for [Flarum 2.1](https://flarum.org/) that lets community members publish and sell digital products, services, physical goods, and subscriptions, with checkout, order tracking, protected downloads, and a production/sandbox payment switch for ToyyibPay.

- **Package:** `otaikajang/flarum-marketplace`
- **Repository:** https://github.com/Xbeed/otaikajang-marketplace
- **License:** MIT

## Requirements

- Flarum `^2.0` (tested on 2.1)
- PHP `^8.3` with `curl` and `mbstring` extensions
- MySQL / MariaDB (other databases supported by Flarum migrations)
- Node.js 20+ and npm — only needed if you rebuild the frontend bundles from `js/src`

## Features

### Marketplace
- **Listings** with title, description, price, status (`draft`, `active`, `archived`, `sold`), and type (`digital`, `physical`, `service`, `subscription`).
- **Forum pages:** marketplace grid (`/marketplace`), listing detail (`/marketplace/listing/:id`), create/edit form (`/marketplace/submit`, `/marketplace/listing/:id/edit`), and buyer/seller dashboard (`/marketplace/dashboard`).
- **Visibility & permissions:** active listings are public; owners also see their drafts. Model visibility scopes and policies enforce ownership for create/update/delete and prevent purchasing your own listing. Orders are visible only to the buyer and admins.
- **Admin dashboard:** statistics (listings, orders, completed orders, revenue), recent listings and orders, plus a **Payment environment** switch.

### Permissions (Admin → Permissions → Marketplace)

Three group-based permissions are registered in Flarum's permission grid and enforced server-side and in the UI:

| Permission | Default groups | Effect |
| --- | --- | --- |
| `marketplace.viewMarketplace` | Guest, Member, Mod, Admin | View the marketplace nav item, listings, and dashboard. When revoked, listing queries return no rows and `/api` reports `canViewMarketplace: false`. |
| `marketplace.submitListing` | Member, Mod, Admin | Create new listings. When revoked, `POST /api/listings` returns `403` and the submit buttons are hidden. |
| `marketplace.editOthersListings` | Mod, Admin | Edit and delete listings owned by other users. Owners can always edit their own listings. |

Default group assignments are seeded by the permission migration and can be changed anytime in **Admin → Permissions**.

### Auto-posting listings as Flarum discussions

From **Admin → Extensions → Marketplace → Auto-post listings to discussions**, an admin can enable automatic creation of a Flarum discussion whenever a new listing is created, choose a **primary tag**, and select any number of **secondary tags**. The generated discussion:

- uses the listing title as the discussion title,
- has a first post with the description, price, type, and a link back to `/marketplace/listing/{id}`,
- is tagged with the configured primary and secondary tags (respecting each tag's `startDiscussion` permission for the posting user),
- records a `discussionTagged` event post and updates tag discussion counts,
- stores its ID in `listings.discussion_id` (exposed as `discussionId` in the API).

### Payments
- **Global Production / Sandbox switch** in Admin → Extensions → Marketplace → *Payment environment*:
  - **Sandbox (simulated):** creates orders and lets buyers complete a simulated payment from their dashboard without contacting a gateway or incurring charges.
  - **Production (live gateway):** creates real bills through ToyyibPay and redirects the buyer to the hosted payment page.
- **ToyyibPay integration:** uses `/index.php/api/createBill`, supports both live (`toyyibpay.com`) and dev/test (`dev.toyyibpay.com`) gateway endpoints, and verifies server-side callbacks with ToyyibPay's `MD5(userSecretKey + status + order_id + refno + "ok")` hash plus amount, bill code, and order checks.
- **Webhook endpoint:** `POST /api/marketplace/webhooks/{method}` (CSRF-exempt). ToyyibPay callbacks are form-encoded and hash-verified; JSON webhooks use HMAC-SHA256 (`X-Marketplace-Signature` or `X-Signature`) with `X-Marketplace-Signature` secrets configured in settings or env vars.
- **CHIP:** sandbox simulation available; live CHIP gateway is not implemented.
- Actor-specific API responses are marked `no-store` so Cloudflare/browsers do not cache them.

### Protected downloads
- Private S3-compatible storage (AWS S3, Cloudflare R2, MinIO) using AWS Signature V4 presigned GET URLs valid for **15 minutes** — no AWS SDK required.
- Downloads are only available after an order is completed, with ownership and file visibility checks before a link is generated.
- Storage credentials can be set in admin settings or environment variables; secrets are never returned in API responses.

## Installation

### 1. Add the path repository (local development / staging)

In the Flarum root `composer.json`:

```json
{
    "repositories": [
        {
            "type": "path",
            "url": "packages/otaikajang-marketplace"
        }
    ],
    "require": {
        "otaikajang/flarum-marketplace": "dev-main"
    },
    "autoload": {
        "psr-4": {
            "Otaikajang\\Marketplace\\": "packages/otaikajang-marketplace/src/"
        }
    }
}
```

Place this extension in `packages/otaikajang-marketplace/`, then run:

```bash
cd /path/to/flarum
composer update otaikajang/flarum-marketplace
php flarum migrate
php flarum extension:enable otaikajang-marketplace
php flarum cache:clear
```

> You can also install it from this Git repository by adding a `vcs` repository pointing to `https://github.com/Xbeed/otaikajang-marketplace` instead of the `path` repository.

### 2. Build frontend assets (if you edit JS/LESS)

Prebuilt bundles are included in `js/dist/`. To rebuild:

```bash
cd packages/otaikajang-marketplace/js
npm install
npm run build
cd /path/to/flarum
php flarum cache:clear
```

### 3. Configure payment environment

1. Open **Admin → Extensions → Marketplace**.
2. In **Payment environment**, select **Sandbox (simulated)** or **Production (live gateway)** and click **Save environment**.
3. For production ToyyibPay, under **Payments** enter:
   - **ToyyibPay user secret key** (`marketplace_toyyibpay_user_secret_key`)
   - **ToyyibPay category code** (`marketplace_toyyibpay_category_code`)
   - Optionally enable **Use ToyyibPay dev (test) gateway** to send bills to `dev.toyyibpay.com` with dev credentials while testing.
4. Set **Store currency** (default `MYR`) and optionally the ToyyibPay / CHIP webhook secrets for JSON HMAC webhooks.
5. Configure **Private storage** (endpoint, bucket, region, access key, secret key) if you serve paid downloadable files from S3/R2.
6. In the **Auto-post listings to discussions** panel, optionally enable auto-posting and choose a primary tag plus secondary tags. Create secondary tags in Flarum first if none exist.
7. Adjust **Admin → Permissions → Marketplace** to control who can view the marketplace, submit listings, and edit others' listings.

#### Environment variable overrides

| Variable | Purpose |
| --- | --- |
| `TOYYIBPAY_USER_SECRET_KEY` | ToyyibPay API user secret key (overrides admin setting) |
| `TOYYIBPAY_CATEGORY_CODE` | ToyyibPay category code (overrides admin setting) |
| `MARKETPLACE_TOYYIBPAY_WEBHOOK_SECRET` | HMAC secret for JSON ToyyibPay webhooks |
| `MARKETPLACE_CHIP_WEBHOOK_SECRET` | HMAC secret for JSON CHIP webhooks |
| `MARKETPLACE_S3_ENDPOINT` | S3/R2 endpoint URL |
| `MARKETPLACE_S3_BUCKET` | Private bucket name |
| `MARKETPLACE_S3_REGION` | Signing region (`auto` for R2) |
| `MARKETPLACE_S3_ACCESS_KEY` | S3 access key ID |
| `MARKETPLACE_S3_SECRET_KEY` | S3 secret access key |

Set **billCallbackUrl** on your ToyyibPay account/category to:

```
https://your-domain.com/api/marketplace/webhooks/toyyibpay
```

The callback URL must be publicly reachable (ToyyibPay does not deliver callbacks to `localhost`).

## Usage

### For buyers
1. Visit `/marketplace` and open a listing.
2. Choose **ToyyibPay** and click **Buy now**.
   - In **Sandbox**, an order is created immediately and a **Complete sandbox payment** button appears in `/marketplace/dashboard`.
   - In **Production**, you are redirected to the ToyyibPay bill URL to pay. On completion, ToyyibPay posts to the callback URL, marks the order `completed`, and redirects back to `/marketplace/dashboard`.
3. Completed orders show download links for attached files (15-minute presigned URLs).

### For sellers / admins
- Publish or edit listings from `/marketplace/submit` or the listing's **Edit listing** button.
- Track your listings, orders, and downloads in `/marketplace/dashboard`.
- Admins manage listings, orders, payment environment, gateway credentials, and private storage from the extension's admin page.

### API endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET/POST` | `/api/listings`, `/api/listings/{id}` | JSON:API listing resources (visibility scoped) |
| `GET` | `/api/orders`, `/api/orders/{id}` | Buyer/admin orders (includes `canSandboxComplete`, `paymentUrl`) |
| `POST` | `/api/marketplace/listings/{id}/purchase` | Start a purchase; returns order + `meta.redirect_url` |
| `POST` | `/api/marketplace/orders/{id}/sandbox-complete` | Complete a simulated sandbox payment (blocked in production) |
| `POST` | `/api/marketplace/webhooks/{method}` | Payment callbacks/webhooks (CSRF-exempt, signature-verified) |
| `GET` | `/api/marketplace/orders/{id}/downloads` | Files available for a completed order |
| `GET` | `/api/marketplace/downloads/{id}` | Presigned download URL for an owned file |

## Security notes

- Never commit `userSecretKey`, S3 secret keys, webhook secrets, or database credentials to source control; configure them in admin settings or server environment variables.
- ToyyibPay callbacks are verified with the MD5 hash before any order status change; JSON webhooks use constant-time HMAC-SHA256 comparison.
- Terminal order states (`cancelled`, `refunded`) cannot regress, and `completed` orders may only transition to `refunded`.
- In production mode, sandbox payment completion is disabled server-side and the sandbox button is hidden in the UI.
