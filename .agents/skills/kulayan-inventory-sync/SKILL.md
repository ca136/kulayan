---
name: kulayan-inventory-sync
description: >-
  Runbook for operating, troubleshooting, and updating Kulayan's 2-way Etsy <-> Shopify
  inventory sync CLI and its always-on Mac mini launchd daemon (`ssh mini`). Use when the
  user asks to check inventory sync logs or status, force a manual sync, re-authorize Etsy
  OAuth write access (`listings_w`), deploy sync CLI updates to the Mac mini, pause/resume
  the background sync job, or investigate 1-of-1 stock discrepancies between Etsy and Shopify.
---

# Kulayan 2-Way Etsy ↔ Shopify Inventory Sync

Keeps inventory synchronized every **10 minutes** between Etsy (`Kulayan`) and Shopify (`cf0jct-qe.myshopify.com`) so 1-of-1 kimono robes and low-stock items never oversell while running paid ads on `kulayan.com`.

## How It Works

- **SKU Linking:** Every migrated Shopify variant carries a deterministic SKU `KUL-<etsy_listing_id>-<etsy_product_id>` linking it to its exact Etsy offering.
- **Delta Engine (`packages/etsy-to-shopify/src/sync/inventory-sync.ts`):**
  - Compares live Etsy and Shopify quantities against the last baseline stored in `data/inventory-sync-state.json`.
  - Applies `targetQty = max(0, last + etsyDelta + shopifyDelta)` so simultaneous sales on both channels subtract cleanly without overwriting each other.
  - On first run (no baseline), defaults to `min(etsyQty, shopifyQty)` (`--init-policy min`) to prevent overselling.
- **1-of-1 Etsy Deactivation:** Etsy rejects `PUT /listings/{id}/inventory` if all offerings on an active listing are `0`. When a listing's total remaining quantity reaches `0`, the sync automatically calls `PATCH /shops/{shopId}/listings/{listingId}` (`state: 'inactive'`) instead.

## Production Deployment (Always-On Mac mini)

- **Host:** `ssh mini` (`pucks-mac-mini.lan`, Apple Silicon macOS)
- **Install directory:** `~/kulayan-sync/`
  - `packages/etsy-to-shopify/dist/cli.js` (compiled JS + production `node_modules`)
  - `.env` and `.etsy-tokens.json` (`chmod 600`, never committed to git)
  - `data/inventory-sync-state.json` (live 388-variant baseline)
  - `data/inventory-sync.log` (auto-trimmed to last 2,000 lines when > 3,000 lines)
  - `run-sync.sh` (timestamped wrapper invoked by `launchd`)
- **LaunchAgent:** `~/Library/LaunchAgents/com.kulayan.inventory-sync.plist` (`Label: com.kulayan.inventory-sync`, `StartInterval: 600`, `RunAtLoad: true`)

## Common Operations

### 1. Check Sync Status & Recent Logs on Mac mini
```bash
ssh mini 'launchctl list | grep com.kulayan.inventory-sync && tail -n 40 ~/kulayan-sync/data/inventory-sync.log'
```
Verify exit code column is `0` and check `~/kulayan-sync/data/launchd-stderr.log` is empty.

### 2. Trigger an Immediate Sync on Mac mini
```bash
ssh mini '~/kulayan-sync/run-sync.sh && tail -n 25 ~/kulayan-sync/data/inventory-sync.log'
```

### 3. Run a Local Read-Only Dry Run (No Writes)
```bash
pnpm migrate status
pnpm migrate sync
```
Useful flags:
- `--apply` — write updates to Shopify/Etsy and save baseline state
- `--direction two-way | etsy-to-shopify | shopify-to-etsy`
- `--init-policy min | etsy | shopify` (only used when no baseline file exists)

### 4. Pause or Resume the Mac mini Daemon
```bash
# Pause
ssh mini 'launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.kulayan.inventory-sync.plist'

# Resume
ssh mini 'launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.kulayan.inventory-sync.plist'
```

### 5. Deploy CLI Code Changes to Mac mini
After editing `packages/etsy-to-shopify/src/`:
```bash
pnpm migrate:build && pnpm test
scp -q packages/etsy-to-shopify/package.json mini:~/kulayan-sync/packages/etsy-to-shopify/
scp -rq packages/etsy-to-shopify/dist mini:~/kulayan-sync/packages/etsy-to-shopify/
ssh mini 'cd ~/kulayan-sync/packages/etsy-to-shopify && /opt/homebrew/bin/npm install --omit=dev --no-audit --no-fund && ~/kulayan-sync/run-sync.sh && tail -n 20 ~/kulayan-sync/data/inventory-sync.log'
```

### 6. Re-Authorize Etsy OAuth (`listings_w`) If Refresh Token Expires
Etsy refresh tokens auto-extend on active use, but expire after 90 days of inactivity or password/revocation changes.
1. Run locally while signed into the Etsy shop owner account (`islanewyork`):
   ```bash
   pnpm migrate auth etsy
   ```
   *(Default scopes: `listings_r listings_w shops_r`.)*
2. Verify write scope locally:
   ```bash
   pnpm migrate status
   ```
3. Copy the refreshed token cache securely to the Mac mini and verify a live run:
   ```bash
   scp -q .etsy-tokens.json mini:~/kulayan-sync/ && ssh mini 'chmod 600 ~/kulayan-sync/.etsy-tokens.json && ~/kulayan-sync/run-sync.sh && tail -n 20 ~/kulayan-sync/data/inventory-sync.log'
   ```
