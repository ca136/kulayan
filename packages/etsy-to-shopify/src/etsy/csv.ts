import fs from 'node:fs';
import { parse } from 'csv-parse/sync';
import type {
  EtsyInventoryProduct,
  EtsyListingFull,
  EtsyListingImage,
  EtsySnapshot,
} from '../types.js';

interface RawEtsyCsvRow {
  TITLE?: string;
  DESCRIPTION?: string;
  PRICE?: string;
  CURRENCY_CODE?: string;
  QUANTITY?: string;
  TAGS?: string;
  MATERIALS?: string;
  SKU?: string;
  'VARIATION 1 TYPE'?: string;
  'VARIATION 1 NAME'?: string;
  'VARIATION 1 VALUES'?: string;
  'VARIATION 2 TYPE'?: string;
  'VARIATION 2 NAME'?: string;
  'VARIATION 2 VALUES'?: string;
  [key: string]: string | undefined;
}

function splitList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Fallback snapshot builder from Etsy's `EtsyListingsDownload.csv`.
 * Note: Etsy CSV exports do NOT contain per-variant inventory counts or per-variant prices;
 * variants are expanded from VARIATION 1 / VARIATION 2 and marked as `listing-level`.
 */
export function buildSnapshotFromEtsyCsv(
  csvPath: string,
  shopName = 'EtsyShop',
): EtsySnapshot {
  const raw = fs.readFileSync(csvPath, 'utf8');
  const rows = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_column_count: true,
  }) as RawEtsyCsvRow[];

  const listings: EtsyListingFull[] = rows.map((row, idx) => {
    const listingId = 900_000_000 + idx + 1;
    const priceNum = Number.parseFloat((row.PRICE ?? '0').replace(/[^0-9.]/g, '')) || 0;
    const priceAmount = Math.round(priceNum * 100);
    const currency = row.CURRENCY_CODE?.trim() || 'USD';
    const totalQty = Number.parseInt(row.QUANTITY ?? '0', 10) || 0;

    const images: EtsyListingImage[] = [];
    for (let i = 1; i <= 10; i++) {
      const url = row[`IMAGE${i}`]?.trim();
      if (url) {
        images.push({
          listing_image_id: listingId * 100 + i,
          rank: i,
          url_fullxfull: url,
        });
      }
    }

    const v1Name = row['VARIATION 1 NAME']?.trim();
    const v1Vals = splitList(row['VARIATION 1 VALUES']);
    const v2Name = row['VARIATION 2 NAME']?.trim();
    const v2Vals = splitList(row['VARIATION 2 VALUES']);
    const skus = splitList(row.SKU);

    const products: EtsyInventoryProduct[] = [];
    const combos: Array<Array<{ name: string; value: string }>> = [];

    if (v1Name && v1Vals.length && v2Name && v2Vals.length) {
      for (const a of v1Vals) {
        for (const b of v2Vals) {
          combos.push([
            { name: v1Name, value: a },
            { name: v2Name, value: b },
          ]);
        }
      }
    } else if (v1Name && v1Vals.length) {
      for (const a of v1Vals) {
        combos.push([{ name: v1Name, value: a }]);
      }
    } else {
      combos.push([]);
    }

    const perVariantQty =
      combos.length > 0 ? Math.max(1, Math.floor(totalQty / combos.length)) : totalQty;

    combos.forEach((combo, cIdx) => {
      products.push({
        product_id: listingId * 1000 + cIdx + 1,
        sku: skus[cIdx] ?? skus[0] ?? '',
        is_deleted: false,
        offerings: [
          {
            offering_id: listingId * 1000 + cIdx + 1,
            quantity: combos.length === 1 ? totalQty : perVariantQty,
            is_enabled: true,
            price: { amount: priceAmount, divisor: 100, currency_code: currency },
          },
        ],
        property_values: combo.map((c, pIdx) => ({
          property_id: pIdx + 1,
          property_name: c.name,
          value_ids: [cIdx + 1],
          values: [c.value],
        })),
      });
    });

    return {
      listing_id: listingId,
      title: (row.TITLE ?? `Listing ${idx + 1}`).trim(),
      description: (row.DESCRIPTION ?? '').trim(),
      state: 'active',
      quantity: totalQty,
      tags: splitList(row.TAGS),
      materials: splitList(row.MATERIALS),
      price: { amount: priceAmount, divisor: 100, currency_code: currency },
      skus,
      images,
      inventory: {
        products,
        price_on_property: [],
        quantity_on_property: [],
        sku_on_property: [],
      },
      inventoryGranularity: combos.length > 1 ? 'listing-level' : 'variant-level',
    };
  });

  return {
    pulledAt: new Date().toISOString(),
    source: 'etsy-csv',
    shop: {
      shop_id: 0,
      shop_name: shopName,
      currency_code: 'USD',
    },
    sections: [],
    listings,
    reviews: [],
  };
}
