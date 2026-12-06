#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import { loadEnv, readEtsyTokenCache, WORKSPACE_ROOT } from './env.js';
import { runEtsyPkceOAuth } from './etsy/oauth.js';
import { EtsyClient } from './etsy/client.js';
import { buildSnapshotFromEtsyCsv } from './etsy/csv.js';
import { buildMigrationPlan } from './planner/color-grouper.js';
import { ShopifyAdminClient } from './shopify/client.js';
import {
  runInventorySync,
  type InitPolicy,
  type SyncDirection,
} from './sync/inventory-sync.js';
import type {
  EtsySnapshot,
  GroupingStrategy,
  MigrationPlan,
} from './types.js';

loadEnv();

const DEFAULT_DATA_DIR = path.join(WORKSPACE_ROOT, 'data');
const DEFAULT_SNAPSHOT = path.join(DEFAULT_DATA_DIR, 'etsy-snapshot.json');
const DEFAULT_PLAN = path.join(DEFAULT_DATA_DIR, 'migration-plan.json');
const DEFAULT_REVIEWS = path.join(DEFAULT_DATA_DIR, 'storefront-reviews.json');
const DEFAULT_SYNC_STATE = path.join(DEFAULT_DATA_DIR, 'inventory-sync-state.json');

function ensureDir(filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

const program = new Command();

program
  .name('etsy-to-shopify')
  .description(
    'Open-source CLI to migrate Etsy shops to Shopify via Etsy Open API v3 and Shopify Admin GraphQL productSet.',
  )
  .version('0.1.0');

const authCmd = program.command('auth').description('Authenticate with APIs');

authCmd
  .command('etsy')
  .description('Run Etsy Open API v3 OAuth 2.0 PKCE login flow')
  .option(
    '--scopes <scopes>',
    'Space-separated Etsy OAuth scopes',
    'listings_r listings_w shops_r',
  )
  .action(async (opts: { scopes: string }) => {
    const scopes = opts.scopes.split(/\s+/).filter(Boolean);
    const cache = await runEtsyPkceOAuth({ scopes });
    console.log('\nSaved Etsy OAuth token cache successfully.');
    if (cache.expires_at) {
      console.log(`Access token expires at: ${new Date(cache.expires_at).toISOString()}`);
    }
    console.log('Refresh token stored: ' + (cache.refresh_token ? 'yes' : 'no'));
  });

program
  .command('pull')
  .description(
    'Pull shop listings, per-variant inventory, images, sections, and reviews from Etsy',
  )
  .option('--shop <name>', 'Etsy shop name', process.env.ETSY_SHOP_NAME)
  .option('--shop-id <id>', 'Etsy numeric shop_id', process.env.ETSY_SHOP_ID)
  .option('--state <state>', 'Listing state (active|draft|inactive)', 'active')
  .option(
    '--from-csv <file>',
    'Fallback: build snapshot from EtsyListingsDownload.csv instead of Etsy API',
  )
  .option('--out <file>', 'Output snapshot JSON path', DEFAULT_SNAPSHOT)
  .action(
    async (opts: {
      shop?: string;
      shopId?: string;
      state: 'active' | 'draft' | 'inactive';
      fromCsv?: string;
      out: string;
    }) => {
      let snapshot: EtsySnapshot;

      if (opts.fromCsv) {
        const csvPath = path.resolve(opts.fromCsv);
        console.log(`Building snapshot from CSV: ${csvPath}`);
        snapshot = buildSnapshotFromEtsyCsv(csvPath, opts.shop || 'EtsyShop');
        console.log(
          `Parsed ${snapshot.listings.length} listings from CSV (note: per-variant stock is estimated from listing-level quantity).`,
        );
      } else {
        if (!opts.shop && !opts.shopId) {
          throw new Error('Provide --shop <name>, --shop-id <id>, or set ETSY_SHOP_NAME in .env');
        }
        const client = new EtsyClient();
        snapshot = await client.pullFullSnapshot({
          shopName: opts.shop,
          shopId: opts.shopId ? Number(opts.shopId) : undefined,
          state: opts.state,
          onProgress: (msg) => console.log(`  ${msg}`),
        });
      }

      ensureDir(opts.out);
      fs.writeFileSync(opts.out, JSON.stringify(snapshot, null, 2) + '\n');
      console.log(`\nWrote snapshot to ${opts.out}`);
      console.log(
        `Summary: ${snapshot.listings.length} listings, ${snapshot.sections.length} sections, ${snapshot.reviews.length} reviews.`,
      );
    },
  );

program
  .command('plan')
  .description(
    'Analyze Etsy snapshot, group separate-listing color variants, and generate an editable migration plan',
  )
  .option('--in <file>', 'Input snapshot JSON path', DEFAULT_SNAPSHOT)
  .option('--out <file>', 'Output migration plan JSON path', DEFAULT_PLAN)
  .option(
    '--strategy <strategy>',
    'Color listing grouping strategy: merge | sibling-link | separate',
    'merge',
  )
  .option('--status <status>', 'Shopify product status: ACTIVE | DRAFT', 'ACTIVE')
  .option('--reviews-out <file>', 'Output storefront-ready reviews JSON path', DEFAULT_REVIEWS)
  .action(
    (opts: {
      in: string;
      out: string;
      strategy: GroupingStrategy;
      status: 'ACTIVE' | 'DRAFT';
      reviewsOut: string;
    }) => {
      if (!fs.existsSync(opts.in)) {
        throw new Error(`Snapshot file not found: ${opts.in}. Run \`pull\` first.`);
      }
      const snapshot = JSON.parse(fs.readFileSync(opts.in, 'utf8')) as EtsySnapshot;
      const plan = buildMigrationPlan(snapshot, {
        strategy: opts.strategy,
        status: opts.status,
      });

      ensureDir(opts.out);
      fs.writeFileSync(opts.out, JSON.stringify(plan, null, 2) + '\n');

      // Export storefront-ready reviews mapped by Shopify product handle
      const reviewsByHandle: Record<
        string,
        Array<{ rating: number; review: string; createdAt: string }>
      > = {};
      for (const product of plan.products) {
        const collected = product.sourceListingIds.flatMap(
          (id) => plan.reviewsByListingId[String(id)] ?? [],
        );
        if (collected.length > 0) {
          reviewsByHandle[product.handle] = collected
            .sort((a, b) => b.created_timestamp - a.created_timestamp)
            .map((r) => ({
              rating: r.rating,
              review: r.review,
              createdAt: new Date(r.created_timestamp * 1000).toISOString(),
            }));
        }
      }

      ensureDir(opts.reviewsOut);
      fs.writeFileSync(
        opts.reviewsOut,
        JSON.stringify(
          {
            shopName: snapshot.shop.shop_name,
            reviewAverage: snapshot.shop.review_average ?? null,
            reviewCount: snapshot.shop.review_count ?? snapshot.reviews.length,
            reviewsByHandle,
          },
          null,
          2,
        ) + '\n',
      );

      console.log('\nMigration Plan Generated');
      console.log('------------------------');
      console.log(`Strategy:             ${plan.strategy}`);
      console.log(`Source Etsy listings: ${plan.summary.sourceListings}`);
      console.log(`Shopify products:     ${plan.summary.plannedProducts}`);
      console.log(`Shopify variants:     ${plan.summary.plannedVariants}`);
      console.log(`Shopify collections:  ${plan.summary.plannedCollections}`);
      console.log(`Color families found: ${plan.summary.mergedColorFamilies}`);
      console.log(`Warnings:             ${plan.summary.warningsCount}`);
      console.log(`\nPlan written to:      ${opts.out}`);
      console.log(`Reviews written to:   ${opts.reviewsOut}\n`);

      // Print preview of grouped color families so user can inspect before pushing
      const grouped = plan.products.filter(
        (p) => p.sourceListingIds.length > 1 || p.siblingSwatches?.length,
      );
      if (grouped.length > 0) {
        console.log('Detected Color Families (sample):');
        for (const p of grouped.slice(0, 15)) {
          const colors =
            p.options.find((o) => o.name === 'Color')?.values.join(', ') ??
            p.detectedColor ??
            '';
          console.log(
            `  - [${p.groupingStrategy}] ${p.title} (${p.sourceListingIds.length} listing(s), ${p.variants.length} variants) -> ${colors}`,
          );
        }
        if (grouped.length > 15) {
          console.log(`  ... and ${grouped.length - 15} more`);
        }
      }
    },
  );

program
  .command('push')
  .description('Push migration plan to Shopify (dry-run by default; pass --apply to write)')
  .option('--in <file>', 'Input migration plan JSON path', DEFAULT_PLAN)
  .option('--apply', 'Actually execute Shopify mutations (default is dry-run)', false)
  .option('--limit <n>', 'Only process the first N products (great for a smoke test)')
  .option('--skip-collections', 'Skip creating/updating Shopify collections', false)
  .action(
    async (opts: {
      in: string;
      apply: boolean;
      limit?: string;
      skipCollections: boolean;
    }) => {
      if (!fs.existsSync(opts.in)) {
        throw new Error(`Plan file not found: ${opts.in}. Run \`plan\` first.`);
      }
      const plan = JSON.parse(fs.readFileSync(opts.in, 'utf8')) as MigrationPlan;
      const limit = opts.limit ? Number.parseInt(opts.limit, 10) : plan.products.length;
      const targets = plan.products.slice(0, limit);

      if (!opts.apply) {
        console.log('\n[DRY RUN] No changes will be written to Shopify.');
        console.log(
          `Would upsert ${targets.length} products (${targets.reduce((s, p) => s + p.variants.length, 0)} variants) and ${opts.skipCollections ? 0 : plan.collections.length} collections.`,
        );
        for (const p of targets.slice(0, 10)) {
          const totalStock = p.variants.reduce((s, v) => s + v.quantity, 0);
          console.log(
            `  • ${p.handle} — "${p.title}" (${p.variants.length} variants, ${totalStock} units, ${p.media.length} images)`,
          );
        }
        if (targets.length > 10) {
          console.log(`  ... and ${targets.length - 10} more products`);
        }
        console.log('\nRun with `--apply` (and optionally `--limit 3` for a smoke test) to write to Shopify.');
        return;
      }

      const client = new ShopifyAdminClient();
      const [locationId, publications] = await Promise.all([
        client.getPrimaryLocationId(),
        client.getPublications(),
      ]);

      const publishTargets = publications.filter((p) =>
        /hydrogen|online store|headless/i.test(p.name),
      );
      const pubIds = publishTargets.map((p) => p.id);

      console.log(`Connected to Shopify. Target location: ${locationId}`);
      console.log(
        `Publishing to channels: ${publishTargets.map((p) => p.name).join(', ') || '(none matched)'}\n`,
      );

      const handleToId = new Map<string, string>();
      const failures: Array<{ handle: string; error: string }> = [];

      for (let i = 0; i < targets.length; i++) {
        const product = targets[i];
        try {
          const saved = await client.upsertProduct(product, locationId);
          handleToId.set(product.handle, saved.id);
          await client.publishResource(saved.id, pubIds);
          console.log(
            `[${i + 1}/${targets.length}] OK  ${saved.handle} (${saved.variantsCount} variants) -> ${saved.id}`,
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          failures.push({ handle: product.handle, error: msg });
          console.error(`[${i + 1}/${targets.length}] ERR ${product.handle}: ${msg}`);
        }
      }

      if (!opts.skipCollections) {
        console.log('\nSyncing collections from Etsy sections...');
        for (const col of plan.collections) {
          const ids = col.productHandles
            .map((h) => handleToId.get(h))
            .filter((id): id is string => Boolean(id));
          if (!ids.length) continue;
          try {
            const colId = await client.ensureCollectionAndAssign(col, ids, pubIds);
            console.log(`  OK  Collection "${col.title}" (${ids.length} products) -> ${colId}`);
          } catch (err) {
            console.error(
              `  ERR Collection "${col.title}": ${err instanceof Error ? err.message : String(err)}`,
            );
          }
        }
      }

      console.log(
        `\nDone! Succeeded: ${handleToId.size}/${targets.length}, Failed: ${failures.length}`,
      );
      if (failures.length > 0) {
        process.exitCode = 1;
      }
    },
  );

program
  .command('sync')
  .description(
    'Two-way inventory sync between Etsy and Shopify using linked SKUs (dry-run by default; pass --apply to write)',
  )
  .option('--shop <name>', 'Etsy shop name', process.env.ETSY_SHOP_NAME)
  .option('--shop-id <id>', 'Etsy numeric shop_id', process.env.ETSY_SHOP_ID)
  .option(
    '--direction <dir>',
    'Sync direction: two-way | etsy-to-shopify | shopify-to-etsy',
    'two-way',
  )
  .option(
    '--init-policy <policy>',
    'First-run conflict tie-breaker when no baseline exists: min | etsy | shopify',
    'min',
  )
  .option('--state <file>', 'Path to inventory sync baseline JSON', DEFAULT_SYNC_STATE)
  .option('--apply', 'Apply inventory updates to Shopify and Etsy (default is dry-run)', false)
  .action(
    async (opts: {
      shop?: string;
      shopId?: string;
      direction: SyncDirection;
      initPolicy: InitPolicy;
      state: string;
      apply: boolean;
    }) => {
      const tokenCache = readEtsyTokenCache();
      const hasWriteScope = Boolean(tokenCache?.scope?.split(/\s+/).includes('listings_w'));
      if (opts.apply && opts.direction !== 'etsy-to-shopify' && !hasWriteScope) {
        throw new Error(
          'Etsy OAuth token is missing `listings_w` write scope. Run `pnpm migrate auth etsy` first to grant write access.',
        );
      }

      const etsyClient = new EtsyClient();
      const shopifyClient = new ShopifyAdminClient();

      let shopId = Number(opts.shopId || process.env.ETSY_SHOP_ID);
      if (!shopId) {
        const shopName = opts.shop || process.env.ETSY_SHOP_NAME;
        if (!shopName) {
          throw new Error(
            'Missing Etsy shop. Set ETSY_SHOP_NAME or ETSY_SHOP_ID in .env, or pass --shop <name>.',
          );
        }
        const shop = await etsyClient.findShopByName(shopName);
        shopId = shop.shop_id;
      }

      const result = await runInventorySync({
        etsyClient,
        shopifyClient,
        shopId,
        stateFilePath: opts.state,
        direction: opts.direction,
        initPolicy: opts.initPolicy,
        apply: opts.apply,
        onProgress: (msg) => console.log(`  ${msg}`),
      });

      console.log(
        `\n${result.applied ? '[APPLIED]' : '[DRY RUN]'} Inventory Sync Summary`,
      );
      console.log('-----------------------------------------');
      console.log(`Linked SKUs scanned:      ${result.totalLinkedSkus} (across ${result.uniqueEtsyListings} Etsy listings)`);
      console.log(`SKUs with changes:        ${result.changes.length}`);
      console.log(`Shopify variant updates:  ${result.shopifyUpdatesCount}`);
      console.log(`Etsy inventory updates:   ${result.etsyInventoryUpdatesCount}`);
      console.log(`Etsy 1-of-1 deactivates:  ${result.etsyDeactivationsCount}`);

      if (result.changes.length > 0) {
        console.log('\nChanges:');
        for (const c of result.changes) {
          const arrow =
            c.decision.updateShopify && c.decision.updateEtsy
              ? 'BOTH'
              : c.decision.updateShopify
                ? 'Etsy -> Shopify'
                : 'Shopify -> Etsy';
          console.log(
            `  • [${arrow}] ${c.productHandle} (${c.variantTitle}) | Etsy:${c.etsyQty} Shopify:${c.shopifyQty} -> Target:${c.decision.targetQty} (${c.decision.reason})`,
          );
        }
      } else {
        console.log('\nAll linked Etsy & Shopify inventory quantities are in sync!');
      }

      if (!result.applied) {
        console.log('\nRun with `--apply` to write changes and save the baseline snapshot.');
      } else {
        console.log(`\nSaved baseline state to ${result.stateFilePath}`);
      }
    },
  );

program
  .command('status')
  .description('Check local credential configuration and connection readiness')
  .action(() => {
    const check = (label: string, ok: boolean, hint: string) =>
      console.log(`  ${ok ? '[OK]  ' : '[MISS]'} ${label}${ok ? '' : ` — ${hint}`}`);

    const tokenCache = readEtsyTokenCache();
    const hasEtsyToken = Boolean(process.env.ETSY_ACCESS_TOKEN || tokenCache?.access_token);
    const hasWriteScope = Boolean(tokenCache?.scope?.split(/\s+/).includes('listings_w'));

    console.log('\nEtsy Open API v3:');
    check('ETSY_SHOP_NAME / ETSY_SHOP_ID', Boolean(process.env.ETSY_SHOP_NAME || process.env.ETSY_SHOP_ID), 'Set ETSY_SHOP_NAME=Kulayan in .env');
    check('ETSY_API_KEYSTRING', Boolean(process.env.ETSY_API_KEYSTRING), 'Copy Keystring from Etsy Developer Portal');
    check('ETSY_API_SHARED_SECRET', Boolean(process.env.ETSY_API_SHARED_SECRET), 'Copy Shared Secret from Etsy Developer Portal');
    check('Etsy OAuth Token', hasEtsyToken, 'Run `pnpm migrate auth etsy`');
    check(
      'Etsy Write Scope (listings_w for 2-way sync)',
      hasWriteScope,
      'Run `pnpm migrate auth etsy` to authorize `listings_r listings_w shops_r`',
    );

    console.log('\nShopify Admin GraphQL API:');
    check('SHOPIFY_SHOP_DOMAIN', Boolean(process.env.SHOPIFY_SHOP_DOMAIN), 'Set SHOPIFY_SHOP_DOMAIN=kulayan.myshopify.com');
    const hasClientCreds = Boolean(
      process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET,
    );
    const hasStaticToken = Boolean(process.env.SHOPIFY_ACCESS_TOKEN);
    check(
      'Shopify Auth (Dev Dashboard Client Credentials or Legacy Token)',
      hasClientCreds || hasStaticToken,
      'Set SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET in .env',
    );
    console.log('');
  });

program.parseAsync(process.argv).catch((err) => {
  console.error('\nError:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
