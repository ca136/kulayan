# Kulayan — Headless Shopify Storefront & Etsy-to-Shopify Migrator

Monorepo containing:

- [`packages/etsy-to-shopify`](./packages/etsy-to-shopify) — Open-source CLI tool to migrate an Etsy shop (listings, per-variant inventory & pricing, images, sections → collections, and reviews) to Shopify via Etsy Open API v3 and Shopify Admin GraphQL API (`productSet`), with built-in support for grouping separate-listing color variants into unified products or sibling swatches.
- `storefront/` *(next)* — High-converting headless Shopify Hydrogen (React Router 7) storefront designed to be reusable as an open-source starter template.

## Quick Start (Migration CLI)

```bash
pnpm install
cp .env.example .env
# Fill in Etsy & Shopify credentials in .env

# 1. Authenticate with Etsy (PKCE OAuth 2.0)
pnpm migrate auth etsy

# 2. Pull full shop snapshot (listings, per-variant inventory, images, sections, reviews)
pnpm migrate pull
# Or if waiting on Etsy API key approval, start from an Etsy CSV export:
pnpm migrate pull --from-csv ./EtsyListingsDownload.csv

# 3. Analyze catalog & detect separate-listing color variants
pnpm migrate plan

# 4. Dry-run Shopify push (no writes)
pnpm migrate push

# 5. Execute Shopify push
pnpm migrate push --apply
```
