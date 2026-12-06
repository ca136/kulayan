# etsy-to-shopify

Open-source CLI to migrate an Etsy shop to Shopify with **exact per-variant inventory & pricing**, **full-resolution images**, **shop sections → collections**, **shop reviews**, and **smart grouping for Etsy shops that create a separate listing per color**.

## Why?

- Etsy's native CSV export drops per-variant inventory quantities and per-variant pricing. This tool uses **Etsy Open API v3** (`getListingsByShop` + `getListingInventory` + `getListingImages` + `getShopSections` + `getReviewsByShop`) — with an optional `--from-csv` fallback if you're still waiting on Etsy API key approval.
- Many Etsy apparel sellers list each color as a separate listing for Etsy SEO. The `plan` step automatically detects sibling color listings and lets you choose per product family:
  - `merge` — Combine sibling color listings into one Shopify product with `Color` + `Size` variants and per-color variant images.
  - `sibling-link` — Keep separate Shopify products (great for ad deep links) and attach a `custom.color_siblings` JSON metafield for instant storefront swatch switching.
  - `separate` — Direct 1:1 migration.
- Uses Shopify's modern **Admin GraphQL `productSet` mutation** (atomic product + options + variants + tracked location inventory + media) and supports **2026 Shopify Dev Dashboard Client Credentials Grant** (`SHOPIFY_CLIENT_ID` / `SHOPIFY_CLIENT_SECRET`) as well as legacy static Admin tokens.

## Usage

```bash
# 1. Authenticate with Etsy (PKCE OAuth 2.0)
etsy-to-shopify auth etsy

# 2. Pull full catalog snapshot from Etsy API v3
etsy-to-shopify pull --shop Kulayan

# (Optional) Fallback from Etsy CSV export while waiting on API approval
etsy-to-shopify pull --from-csv ./EtsyListingsDownload.csv --shop Kulayan

# 3. Build editable migration plan & detect color families
etsy-to-shopify plan --strategy merge

# 4. Dry-run push to Shopify (inspect mutations without writing)
etsy-to-shopify push

# 5. Execute live push to Shopify & publish to Hydrogen / Online Store
etsy-to-shopify push --apply

# 6. Two-way inventory sync between Etsy & Shopify (dry-run by default)
etsy-to-shopify sync
etsy-to-shopify sync --apply
```

## Two-Way Inventory Sync (`sync`)

Keep Etsy and Shopify stock synchronized while running both channels:

- Requires Etsy `listings_w` write scope (requested by default via `etsy-to-shopify auth etsy`).
- Matches Shopify variants to Etsy offerings via deterministic `KUL-<listing_id>-<product_id>` (or `<PREFIX>-<listing_id>-<product_id>`) SKUs.
- Tracks a baseline snapshot (`data/inventory-sync-state.json`) and resolves simultaneous changes with `target = max(0, last + etsyDelta + shopifyDelta)`. On the first run with no baseline, defaults to `min(etsy, shopify)` (`--init-policy min`) to prevent overselling 1-of-1 items.
- Automatically **deactivates** an Etsy listing (`state: 'inactive'`) when all offerings hit `0` (Etsy forbids saving an active listing with zero total stock).

### Sync Options

```bash
etsy-to-shopify sync \
  --direction two-way \      # two-way | etsy-to-shopify | shopify-to-etsy
  --init-policy min \        # min | etsy | shopify (first run only)
  --apply                    # omit for dry-run preview
```

Run `etsy-to-shopify sync --apply` on a 10–15 minute cron or macOS `launchd` schedule to keep 1-of-1 inventory aligned 24/7.
