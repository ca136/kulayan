import fs from 'node:fs';
import path from 'node:path';
import type { EtsyClient } from '../etsy/client.js';
import type { ShopifyAdminClient } from '../shopify/client.js';
import type { EtsyListingInventory } from '../types.js';

export type SyncDirection = 'two-way' | 'etsy-to-shopify' | 'shopify-to-etsy';
export type InitPolicy = 'min' | 'etsy' | 'shopify';

export interface SyncStateEntry {
  quantity: number;
  etsyListingId: number;
  etsyProductId: number;
  shopifyInventoryItemId: string;
  productHandle: string;
  variantTitle: string;
}

export interface SyncStateFile {
  version: 1;
  lastSyncedAt: string;
  items: Record<string, SyncStateEntry>;
}

export interface LinkedSkuRef {
  prefix: string;
  listingId: number;
  productId: number;
}

export interface DeltaDecision {
  targetQty: number;
  updateShopify: boolean;
  updateEtsy: boolean;
  reason: string;
}

export interface PlannedSkuSync {
  sku: string;
  productHandle: string;
  productTitle: string;
  variantTitle: string;
  shopifyInventoryItemId: string;
  etsyListingId: number;
  etsyProductId: number;
  etsyListingState: string;
  etsyQty: number;
  shopifyQty: number;
  lastSyncedQty?: number;
  decision: DeltaDecision;
}

export interface SyncRunResult {
  totalLinkedSkus: number;
  uniqueEtsyListings: number;
  changes: PlannedSkuSync[];
  shopifyUpdatesCount: number;
  etsyInventoryUpdatesCount: number;
  etsyDeactivationsCount: number;
  applied: boolean;
  stateFilePath: string;
}

const LINKED_SKU_RE = /^([A-Z0-9]+)-(\d+)-(\d+)$/i;

export function parseLinkedSku(sku: string): LinkedSkuRef | null {
  const m = sku.trim().match(LINKED_SKU_RE);
  if (!m) return null;
  const listingId = Number(m[2]);
  const productId = Number(m[3]);
  if (!Number.isSafeInteger(listingId) || !Number.isSafeInteger(productId)) {
    return null;
  }
  return {
    prefix: m[1].toUpperCase(),
    listingId,
    productId,
  };
}

/**
 * Pure 2-way delta resolver.
 * - With baseline `lastSyncedQty`: applies both Etsy and Shopify deltas cleanly
 *   (`last + etsyDelta + shopifyDelta`, clamped at >= 0) so simultaneous sales on
 *   both channels subtract accurately without fighting each other.
 * - Without baseline (first run): defaults to `min(etsyQty, shopifyQty)` to
 *   prevent overselling 1-of-1 items.
 */
export function computeTwoWayTarget(input: {
  etsyQty: number;
  shopifyQty: number;
  lastSyncedQty?: number;
  direction: SyncDirection;
  initPolicy: InitPolicy;
}): DeltaDecision {
  const etsyQty = Math.max(0, input.etsyQty);
  const shopifyQty = Math.max(0, input.shopifyQty);

  if (input.direction === 'etsy-to-shopify') {
    return {
      targetQty: etsyQty,
      updateShopify: etsyQty !== shopifyQty,
      updateEtsy: false,
      reason:
        etsyQty !== shopifyQty ? 'etsy-to-shopify authoritative' : 'in-sync',
    };
  }

  if (input.direction === 'shopify-to-etsy') {
    return {
      targetQty: shopifyQty,
      updateShopify: false,
      updateEtsy: shopifyQty !== etsyQty,
      reason:
        shopifyQty !== etsyQty ? 'shopify-to-etsy authoritative' : 'in-sync',
    };
  }

  // Two-way mode
  if (input.lastSyncedQty === undefined) {
    const targetQty =
      input.initPolicy === 'etsy'
        ? etsyQty
        : input.initPolicy === 'shopify'
          ? shopifyQty
          : Math.min(etsyQty, shopifyQty);
    return {
      targetQty,
      updateShopify: targetQty !== shopifyQty,
      updateEtsy: targetQty !== etsyQty,
      reason:
        targetQty !== shopifyQty || targetQty !== etsyQty
          ? `initial baseline (${input.initPolicy})`
          : 'initial baseline (already matching)',
    };
  }

  const last = Math.max(0, input.lastSyncedQty);
  const etsyDelta = etsyQty - last;
  const shopifyDelta = shopifyQty - last;

  if (etsyDelta === 0 && shopifyDelta === 0) {
    return {
      targetQty: last,
      updateShopify: false,
      updateEtsy: false,
      reason: 'in-sync',
    };
  }

  const targetQty = Math.max(0, last + etsyDelta + shopifyDelta);
  const parts: string[] = [];
  if (etsyDelta !== 0) parts.push(`Etsy ${etsyDelta > 0 ? '+' : ''}${etsyDelta}`);
  if (shopifyDelta !== 0) {
    parts.push(`Shopify ${shopifyDelta > 0 ? '+' : ''}${shopifyDelta}`);
  }

  return {
    targetQty,
    updateShopify: targetQty !== shopifyQty,
    updateEtsy: targetQty !== etsyQty,
    reason: parts.join(', '),
  };
}

export function readSyncState(filePath: string): SyncStateFile | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as SyncStateFile;
  } catch {
    return null;
  }
}

export function writeSyncState(filePath: string, state: SyncStateFile): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2) + '\n');
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runInventorySync(options: {
  etsyClient: EtsyClient;
  shopifyClient: ShopifyAdminClient;
  shopId: number;
  stateFilePath: string;
  direction: SyncDirection;
  initPolicy: InitPolicy;
  apply: boolean;
  onProgress?: (msg: string) => void;
}): Promise<SyncRunResult> {
  const log = options.onProgress ?? (() => {});
  const prevState = readSyncState(options.stateFilePath);

  log('Loading Shopify tracked variants...');
  const shopifyVariants = await options.shopifyClient.listVariantInventories();
  const linkedVariants = shopifyVariants
    .map((v) => ({ variant: v, link: parseLinkedSku(v.sku) }))
    .filter(
      (x): x is { variant: (typeof shopifyVariants)[number]; link: LinkedSkuRef } =>
        Boolean(x.link && x.variant.tracked),
    );

  const uniqueListingIds = [
    ...new Set(linkedVariants.map((x) => x.link.listingId)),
  ];
  log(
    `Found ${linkedVariants.length} linked Shopify variants across ${uniqueListingIds.length} Etsy listings.`,
  );

  // Fetch live Etsy listing state & variant inventory (low concurrency for Etsy QPS limits)
  const etsyListingState = new Map<number, string>();
  const etsyInventories = new Map<number, EtsyListingInventory>();
  const concurrency = 3;

  for (let i = 0; i < uniqueListingIds.length; i += concurrency) {
    const chunk = uniqueListingIds.slice(i, i + concurrency);
    await Promise.all(
      chunk.map(async (listingId) => {
        const [listing, inv] = await Promise.all([
          options.etsyClient.getListing(listingId),
          options.etsyClient.getListingInventory(listingId),
        ]);
        etsyListingState.set(listingId, listing.state);
        etsyInventories.set(listingId, inv);
      }),
    );
    if (i + concurrency < uniqueListingIds.length) {
      await sleep(120);
    }
  }

  // Compute sync plan per SKU
  const allPlanned: PlannedSkuSync[] = [];
  for (const { variant, link } of linkedVariants) {
    const stateStr = etsyListingState.get(link.listingId) ?? 'unknown';
    const inv = etsyInventories.get(link.listingId);
    const etsyProd = inv?.products?.find(
      (p) => !p.is_deleted && p.product_id === link.productId,
    );
    const enabledOffering = etsyProd?.offerings?.find(
      (o) => !o.is_deleted && o.is_enabled,
    );
    // If an Etsy listing is no longer active (e.g. sold_out / inactive), effective stock on Etsy is 0
    const etsyQty =
      stateStr === 'active' ? Math.max(0, enabledOffering?.quantity ?? 0) : 0;

    const lastSyncedQty = prevState?.items?.[variant.sku]?.quantity;
    const decision = computeTwoWayTarget({
      etsyQty,
      shopifyQty: variant.quantity,
      lastSyncedQty,
      direction: options.direction,
      initPolicy: options.initPolicy,
    });

    allPlanned.push({
      sku: variant.sku,
      productHandle: variant.productHandle,
      productTitle: variant.productTitle,
      variantTitle: variant.title,
      shopifyInventoryItemId: variant.inventoryItemId,
      etsyListingId: link.listingId,
      etsyProductId: link.productId,
      etsyListingState: stateStr,
      etsyQty,
      shopifyQty: variant.quantity,
      lastSyncedQty,
      decision,
    });
  }

  const changes = allPlanned.filter(
    (p) => p.decision.updateShopify || p.decision.updateEtsy,
  );
  const shopifyUpdates = changes
    .filter((p) => p.decision.updateShopify)
    .map((p) => ({
      inventoryItemId: p.shopifyInventoryItemId,
      quantity: p.decision.targetQty,
    }));

  // Group Etsy updates by listing_id (Etsy updates inventory at listing granularity)
  const etsyUpdatesByListing = new Map<number, Map<number, number>>();
  for (const c of changes) {
    if (!c.decision.updateEtsy) continue;
    let map = etsyUpdatesByListing.get(c.etsyListingId);
    if (!map) {
      map = new Map();
      etsyUpdatesByListing.set(c.etsyListingId, map);
    }
    map.set(c.etsyProductId, c.decision.targetQty);
  }

  // Classify each Etsy listing update as either partial inventory update OR full deactivation
  let etsyInventoryUpdatesCount = 0;
  let etsyDeactivationsCount = 0;
  const etsyActions: Array<{
    listingId: number;
    action: 'deactivate' | 'update-inventory';
    overrides: Map<number, number>;
  }> = [];

  for (const [listingId, overrides] of etsyUpdatesByListing.entries()) {
    const inv = etsyInventories.get(listingId);
    if (!inv) continue;

    // Check whether ANY non-deleted offering on this Etsy listing will remain > 0
    let remainingTotal = 0;
    for (const prod of inv.products ?? []) {
      if (prod.is_deleted) continue;
      const override = overrides.get(prod.product_id);
      for (const off of prod.offerings ?? []) {
        if (off.is_deleted) continue;
        const nextQty =
          override !== undefined
            ? Math.max(0, override)
            : off.is_enabled
              ? Math.max(0, off.quantity)
              : 0;
        remainingTotal += nextQty;
      }
    }

    if (remainingTotal <= 0) {
      etsyDeactivationsCount++;
      etsyActions.push({ listingId, action: 'deactivate', overrides });
    } else {
      etsyInventoryUpdatesCount++;
      etsyActions.push({ listingId, action: 'update-inventory', overrides });
    }
  }

  if (options.apply) {
    if (shopifyUpdates.length > 0) {
      const locationId = await options.shopifyClient.getPrimaryLocationId();
      log(`Updating ${shopifyUpdates.length} Shopify variant quantities...`);
      await options.shopifyClient.setInventoryQuantities(
        locationId,
        shopifyUpdates,
      );
    }

    for (const act of etsyActions) {
      const stateStr = etsyListingState.get(act.listingId);
      if (act.action === 'deactivate') {
        if (stateStr === 'active') {
          log(`Deactivating sold-out Etsy listing #${act.listingId}...`);
          await options.etsyClient.updateListingState(
            options.shopId,
            act.listingId,
            'inactive',
          );
        }
      } else {
        const inv = etsyInventories.get(act.listingId)!;
        log(
          `Updating Etsy listing #${act.listingId} (${act.overrides.size} variant(s))...`,
        );
        await options.etsyClient.updateListingInventory(
          act.listingId,
          inv,
          act.overrides,
        );
        if (stateStr !== 'active') {
          log(`Re-activating restocked Etsy listing #${act.listingId}...`);
          await options.etsyClient.updateListingState(
            options.shopId,
            act.listingId,
            'active',
          );
        }
      }
      await sleep(150);
    }

    // Persist new baseline state for next delta sync
    const nextItems: Record<string, SyncStateEntry> = {};
    for (const p of allPlanned) {
      nextItems[p.sku] = {
        quantity: p.decision.targetQty,
        etsyListingId: p.etsyListingId,
        etsyProductId: p.etsyProductId,
        shopifyInventoryItemId: p.shopifyInventoryItemId,
        productHandle: p.productHandle,
        variantTitle: p.variantTitle,
      };
    }
    writeSyncState(options.stateFilePath, {
      version: 1,
      lastSyncedAt: new Date().toISOString(),
      items: nextItems,
    });
  }

  return {
    totalLinkedSkus: allPlanned.length,
    uniqueEtsyListings: uniqueListingIds.length,
    changes,
    shopifyUpdatesCount: shopifyUpdates.length,
    etsyInventoryUpdatesCount,
    etsyDeactivationsCount,
    applied: options.apply,
    stateFilePath: options.stateFilePath,
  };
}
