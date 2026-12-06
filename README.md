# Kulayan — Headless Shopify Storefront & Etsy-to-Shopify Toolkit

Monorepo powering **https://kulayan.com/** and its open-source Etsy → Shopify migration & 2-way inventory sync toolkit:

- [`packages/etsy-to-shopify`](./packages/etsy-to-shopify) — Open-source TypeScript CLI to migrate an Etsy shop (listings, per-variant inventory & pricing, full-res images, sections → collections, and reviews) to Shopify via **Etsy Open API v3** and **Shopify Admin GraphQL (`productSet`)**, plus a **2-way delta inventory sync** (`sync`) that automatically deactivates 1-of-1 Etsy listings when stock reaches `0`.
- [`storefront/`](./storefront) — High-converting headless **Shopify Hydrogen (React Router 7 + TypeScript + Tailwind CSS v4)** storefront deployed on **Shopify Oxygen** with self-hosted variable fonts, interactive color swatches, campaign bundle landing pages (`/l/bridal-party`, `/l/essentials-bundle`), lean idle-deferred Meta Pixel + GA4 + Shopify CAPI, and full SEO + AI/GEO feeds (`/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, `/api/catalog.json`).

---

## Quick Start (Migration & 2-Way Sync CLI)

```bash
pnpm install
cp .env.example .env
# Fill in Etsy & Shopify credentials in .env

# 1. Authenticate with Etsy (PKCE OAuth 2.0 — includes listings_w for 2-way sync)
pnpm migrate auth etsy

# 2. Pull full shop snapshot (listings, per-variant inventory, images, sections, reviews)
pnpm migrate pull
# Or start from an Etsy CSV export while waiting on Etsy API key approval:
pnpm migrate pull --from-csv ./EtsyListingsDownload.csv

# 3. Analyze catalog & detect separate-listing color variants
pnpm migrate plan

# 4. Dry-run & execute Shopify push
pnpm migrate push
pnpm migrate push --apply

# 5. Two-way Etsy <-> Shopify inventory sync (dry-run by default)
pnpm migrate sync
pnpm migrate sync --apply
```

### Always-On 2-Way Inventory Sync (macOS `launchd`)

To run `sync --apply` automatically every 10 minutes on an always-on Mac (e.g., a Mac mini):

1. Build the CLI (`pnpm migrate:build`) and copy `packages/etsy-to-shopify/package.json`, `packages/etsy-to-shopify/dist/`, `.env`, `.etsy-tokens.json` (`chmod 600`), and `data/inventory-sync-state.json` to `~/kulayan-sync/` on the host.
2. Install only the 2 production runtime dependencies (`npm install --omit=dev` inside `~/kulayan-sync/packages/etsy-to-shopify`).
3. Add a `~/Library/LaunchAgents/com.kulayan.inventory-sync.plist` job with `StartInterval` set to `600` (10 minutes) running `node packages/etsy-to-shopify/dist/cli.js sync --apply`, then load it with `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.kulayan.inventory-sync.plist`.

For full Mac mini operational commands, log checks, and OAuth token refresh steps, see the workspace skill at [`.agents/skills/kulayan-inventory-sync/SKILL.md`](./.agents/skills/kulayan-inventory-sync/SKILL.md).

---

## Storefront Development (`storefront/`)

```bash
pnpm --filter storefront codegen
pnpm --filter storefront lint
pnpm typecheck
pnpm build
```

Pushing to `main` automatically deploys `storefront/` to **Shopify Oxygen** via GitHub Actions. Configure `PUBLIC_META_PIXEL_ID` and `PUBLIC_GA4_MEASUREMENT_ID` in Shopify Oxygen Production environment variables to enable lean storefront ad tracking alongside Shopify's native **Facebook & Instagram** and **Google & YouTube** sales channels.
