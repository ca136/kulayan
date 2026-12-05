#!/usr/bin/env node
/**
 * Curates Kulayan's raw Etsy snapshot (79 listings with Etsy SEO clones)
 * into a crisp, deduplicated boutique Shopify migration plan (46 products,
 * 4 clean collections, compareAtPrice on discounted kimono duplicates,
 * clean titles, stripped "CLEARANCE" banners, and storefront reviews JSON).
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  descriptionToHtml,
  formatMoney,
  getHexForColor,
  slugify,
} from '../packages/etsy-to-shopify/dist/planner/color-grouper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SNAPSHOT_PATH = path.join(ROOT, 'data', 'etsy-snapshot.json');
const PLAN_OUT = path.join(ROOT, 'data', 'migration-plan.json');
const REVIEWS_OUT = path.join(ROOT, 'storefront', 'app', 'data', 'migrated-reviews.json');

const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
const byId = new Map(snapshot.listings.map((l) => [l.listing_id, l]));

function cleanDescription(raw) {
  return (raw || '')
    .replace(/▲\s*CLEARANCE\s*▲\s*/gi, '')
    .replace(/^\s*CLEARANCE[!:\-–—\s]*/i, '')
    .trim();
}

function normalizeOptionName(name) {
  const n = (name || '').trim();
  if (/^primary\s+colou?r$/i.test(n) || /^colour$/i.test(n)) return 'Color';
  if (/^size\b/i.test(n)) return 'Size';
  if (/^quantity$/i.test(n)) return 'Pack Size';
  return n || 'Option';
}

function normalizeQuantityVal(val) {
  return val
    .replace(/\b1\s*pcs?\b/i, '1 Piece')
    .replace(/\b1\s*piece\b/i, '1 Piece')
    .replace(/\b(?:set of\s*)?3\s*(?:pcs?|pieces?)\b/i, '3-Pack')
    .replace(/\b(?:set of\s*)?5\s*(?:pcs?|pieces?)\b/i, '5-Pack')
    .replace(/\b(?:set of\s*)?10\s*(?:pcs?|pieces?)\b/i, '10-Pack')
    .trim();
}

function extractCleanVariants(listing, compareAtPriceByKey = null) {
  const enabled = listing.inventory.products.filter(
    (p) => !p.is_deleted && p.offerings.some((o) => o.is_enabled && !o.is_deleted),
  );

  const optionMap = new Map();
  const variants = [];

  for (const prod of enabled) {
    const offering = prod.offerings.find((o) => o.is_enabled && !o.is_deleted);
    if (!offering) continue;

    const optionValues = [];
    for (const pv of prod.property_values) {
      const optName = normalizeOptionName(pv.property_name);
      let val = pv.values.join(' / ').trim() || 'Default';
      if (optName === 'Pack Size') val = normalizeQuantityVal(val);
      // Skip single-value noise properties like Pattern(1) / Sleeve length(1) if listing has >1 props
      if (
        prod.property_values.length > 1 &&
        /^(pattern|sleeve length)$/i.test(optName)
      ) {
        continue;
      }
      if (!optionMap.has(optName)) optionMap.set(optName, []);
      if (!optionMap.get(optName).includes(val)) optionMap.get(optName).push(val);
      optionValues.push({optionName: optName, name: val});
    }

    if (optionValues.length === 0) {
      if (!optionMap.has('Title')) optionMap.set('Title', []);
      if (!optionMap.get('Title').includes('Default Title')) {
        optionMap.get('Title').push('Default Title');
      }
      optionValues.push({optionName: 'Title', name: 'Default Title'});
    }

    const price = formatMoney(offering.price);
    const key = optionValues.map((o) => `${o.optionName}:${o.name}`).join('|').toLowerCase();
    let compareAtPrice;
    if (compareAtPriceByKey) {
      const orig = compareAtPriceByKey.get(key);
      if (orig && Number.parseFloat(orig) > Number.parseFloat(price)) {
        compareAtPrice = orig;
      }
    }

    variants.push({
      sku: prod.sku || `KUL-${listing.listing_id}-${prod.product_id}`,
      price,
      ...(compareAtPrice ? {compareAtPrice} : {}),
      quantity: Math.max(0, offering.quantity),
      optionValues,
      sourceListingId: listing.listing_id,
      sourceProductId: prod.product_id,
    });
  }

  // Dedupe any accidentally identical option value combinations
  const seenKey = new Set();
  const dedupedVariants = [];
  for (const v of variants) {
    const k = v.optionValues.map((o) => `${o.optionName}=${o.name}`).join('|');
    if (seenKey.has(k)) continue;
    seenKey.add(k);
    dedupedVariants.push(v);
  }

  const options = Array.from(optionMap.entries()).map(([name, values]) => ({
    name,
    values,
  }));

  return {options, variants: dedupedVariants};
}

function collectMedia(listings, title, maxImages = 12) {
  const media = [];
  const seen = new Set();
  for (const l of listings) {
    for (let i = 0; i < l.images.length; i++) {
      const img = l.images[i];
      if (!img.url_fullxfull || seen.has(img.url_fullxfull)) continue;
      seen.add(img.url_fullxfull);
      media.push({
        url: img.url_fullxfull,
        alt: img.alt_text?.trim() || `${title} — Photo ${media.length + 1}`,
        hexCode: img.hex_code ? `#${img.hex_code}` : null,
      });
      if (media.length >= maxImages) return media;
    }
  }
  return media;
}

function dedupeTags(listings, extra = []) {
  const seen = new Set();
  const out = [];
  for (const t of [
    ...extra,
    ...listings.flatMap((l) => [...(l.tags || []), ...(l.materials || [])]),
  ]) {
    const clean = (t || '').trim();
    if (!clean) continue;
    const k = clean.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(clean);
    }
  }
  return out.slice(0, 30);
}

function buildCompareMap(olderListing) {
  if (!olderListing) return null;
  const {variants} = extractCleanVariants(olderListing);
  const map = new Map();
  for (const v of variants) {
    const k = v.optionValues.map((o) => `${o.optionName}:${o.name}`).join('|').toLowerCase();
    map.set(k, v.price);
  }
  return map;
}

// Explicit curated definitions for deduplicated multi-clone families & exact kimono pairs
const CURATED_GROUPS = [
  // === ORGANIC TOPS & WRAPS ===
  {
    title: 'Organic Bamboo Cowl Neck Tee',
    handle: 'organic-bamboo-cowl-neck-tee',
    collection: 'Organic Tops & Wraps',
    productType: 'Organic Tops & Wraps',
    primaryId: 778012193,
    cloneIds: [778356919, 778033169, 778423745, 764154674, 766626662, 778034827, 764547122],
    extraTags: ['organic bamboo', 'cowl neck', 'bestseller'],
  },
  {
    title: 'Long-Sleeve Bamboo Cowl Neck Wrap Top',
    handle: 'long-sleeve-bamboo-cowl-neck-wrap-top',
    collection: 'Organic Tops & Wraps',
    productType: 'Organic Tops & Wraps',
    primaryId: 722642031,
    cloneIds: [1103669640, 1117611609, 1103670718, 1117612555, 1117614101, 723799383],
    extraTags: ['organic bamboo', 'long sleeve', 'wrap top'],
  },
  {
    title: 'Convertible Bamboo Infinity Wrap Top',
    handle: 'convertible-bamboo-infinity-wrap-top',
    collection: 'Organic Tops & Wraps',
    productType: 'Organic Tops & Wraps',
    primaryId: 709939516,
    cloneIds: [821942399, 808051898, 821946137, 735133869, 709939816],
    extraTags: ['organic bamboo', 'convertible wrap', 'travel essential'],
  },
  {
    title: 'Japanese Floral Organic Bamboo Hoodie Wrap',
    handle: 'japanese-floral-bamboo-hoodie-wrap',
    collection: 'Organic Tops & Wraps',
    productType: 'Organic Tops & Wraps',
    primaryId: 41470301,
    cloneIds: [],
    extraTags: ['organic bamboo', 'one of a kind', 'hoodie wrap'],
  },

  // === ORGANIC UNDIES ===
  {
    title: 'Organic Bamboo & Cotton Boybriefs',
    handle: 'organic-bamboo-cotton-boybriefs',
    collection: 'Organic Undies',
    productType: 'Organic Undies',
    primaryId: 4598969211,
    cloneIds: [4598999706, 4598973517],
    extraTags: ['organic underwear', 'boybriefs', 'bestseller', 'multipack'],
  },
  {
    title: 'Organic Bamboo & Cotton Thong',
    handle: 'organic-bamboo-cotton-thong',
    collection: 'Organic Undies',
    productType: 'Organic Undies',
    primaryId: 1270631966,
    cloneIds: [717116280, 1270631422, 1284651289, 730970575],
    extraTags: ['organic underwear', 'thong', 'bestseller', 'multipack'],
  },
  {
    title: 'Organic Bamboo Mid-Rise Everyday Panties',
    handle: 'organic-bamboo-mid-rise-panties',
    collection: 'Organic Undies',
    productType: 'Organic Undies',
    primaryId: 1140674332,
    cloneIds: [1142091892],
    extraTags: ['organic underwear', 'mid-rise', 'elastic-free', 'multipack'],
  },

  // === SKIRTS, LEGGINGS & BRIDAL ===
  {
    title: 'Bohemian Ruffle Maxi Skirt — Black',
    handle: 'bohemian-ruffle-maxi-skirt-black',
    collection: 'Skirts, Leggings & Bridal',
    productType: 'Skirts',
    primaryId: 1253031025,
    cloneIds: [],
    detectedColor: 'Black',
    siblingGroup: 'ruffle-maxi-skirt',
    extraTags: ['maxi skirt', 'bohemian'],
  },
  {
    title: 'Bohemian Ruffle Maxi Skirt — Pink Floral',
    handle: 'bohemian-ruffle-maxi-skirt-pink',
    collection: 'Skirts, Leggings & Bridal',
    productType: 'Skirts',
    primaryId: 1239038042,
    cloneIds: [1248469225, 1234498522],
    detectedColor: 'Pink',
    siblingGroup: 'ruffle-maxi-skirt',
    extraTags: ['maxi skirt', 'bohemian'],
  },
  {
    title: 'Bohemian Ruffle Maxi Skirt — Blue Floral',
    handle: 'bohemian-ruffle-maxi-skirt-blue',
    collection: 'Skirts, Leggings & Bridal',
    productType: 'Skirts',
    primaryId: 778102217,
    cloneIds: [],
    detectedColor: 'Blue',
    siblingGroup: 'ruffle-maxi-skirt',
    extraTags: ['maxi skirt', 'bohemian'],
  },
  {
    title: 'Fleece-Lined Organic Bamboo Leggings',
    handle: 'fleece-lined-organic-bamboo-leggings',
    collection: 'Skirts, Leggings & Bridal',
    productType: 'Leggings',
    primaryId: 174157043,
    cloneIds: [],
    extraTags: ['organic bamboo', 'fleece lined', 'leggings'],
  },
  {
    title: 'Dark Silver Sequin Bridal Bolero',
    handle: 'dark-silver-sequin-bridal-bolero',
    collection: 'Skirts, Leggings & Bridal',
    productType: 'Bridal',
    primaryId: 490376573,
    cloneIds: [],
    extraTags: ['bridal', 'wedding', 'bolero'],
  },

  // === DUPLICATE KIMONO PAIRS (newer discounted listing + older full price as compareAtPrice) ===
  {
    title: 'Black Silky Kimono Robe',
    handle: 'black-silky-kimono-robe',
    collection: 'Kimono Robes',
    productType: 'Kimono Robes',
    primaryId: 4587343941,
    cloneIds: [1070850152],
    compareFromId: 1070850152,
    extraTags: ['kimono robe', 'bridal', 'travel robe', 'faux silk'],
  },
  {
    title: 'Navy Floral Silky Kimono Robe',
    handle: 'navy-floral-silky-kimono-robe',
    collection: 'Kimono Robes',
    productType: 'Kimono Robes',
    primaryId: 4587348594,
    cloneIds: [1080058708],
    compareFromId: 1080058708,
    extraTags: ['kimono robe', 'bridal', 'travel robe', 'faux silk'],
  },
  {
    title: 'Paisley Blue Silky Kimono Robe',
    handle: 'paisley-blue-silky-kimono-robe',
    collection: 'Kimono Robes',
    productType: 'Kimono Robes',
    primaryId: 4587342113,
    cloneIds: [1094006775],
    compareFromId: 1094006775,
    extraTags: ['kimono robe', 'bridal', 'travel robe', 'faux silk'],
  },
  {
    title: 'Modern Floral Silky Kimono Robe',
    handle: 'modern-floral-silky-kimono-robe',
    collection: 'Kimono Robes',
    productType: 'Kimono Robes',
    primaryId: 4587345470,
    cloneIds: [1086368608],
    compareFromId: 1086368608,
    extraTags: ['kimono robe', 'bridal', 'gift', 'faux silk'],
  },
  {
    title: 'Green Paisley Silky Kimono Robe',
    handle: 'green-paisley-silky-kimono-robe',
    collection: 'Kimono Robes',
    productType: 'Kimono Robes',
    primaryId: 4587340332,
    cloneIds: [1239096810],
    compareFromId: 1239096810,
    extraTags: ['kimono robe', 'bridal', 'travel robe', 'faux silk'],
  },
  {
    title: 'Blue Paisley Silky Kimono Robe',
    handle: 'blue-green-vibrant-silky-kimono-robe',
    collection: 'Kimono Robes',
    productType: 'Kimono Robes',
    primaryId: 4610057944,
    cloneIds: [],
    extraTags: ['kimono robe', 'bridal', 'travel robe', 'faux silk'],
  },
];

// Clean boutique titles for the remaining unique Kimono Robes
const KIMONO_TITLE_OVERRIDES = {
  4610058373: 'Ruby Red Lotus Silky Kimono Robe',
  4610079150: 'Turquoise Lotus Silky Kimono Robe',
  1100312029: 'Blue-Green Chevron Silky Kimono Robe',
  4603767241: 'Pink Earth Tone Silky Kimono Robe',
  4603784234: 'Pink & Blue Paisley Silky Kimono Robe',
  4603779894: 'Orange Victorian Floral Kimono Robe',
  4603754957: 'Red Jewel Floral Silky Kimono Robe',
  4603599834: 'Modern Travel Silky Kimono Duster',
  4596278258: 'Red-Belt Travel Silky Kimono Robe',
  4596268044: 'Belted Satin Travel Kimono Robe',
  4595399108: 'Golden Yellow Floral Silky Kimono Robe',
  4480283294: 'Yellow Rainbow Floral Bridal Kimono Robe',
  1253095755: 'Black Sunflower Silky Kimono Robe',
  650999592: 'Purple Geometric Short Kimono Robe',
  1086378552: 'Blue Palm Tree Short Kimono Robe',
  778916883: 'Turquoise Petite Silky Kimono Robe',
  664833243: 'Turquoise Geometric Silky Kimono Robe',
  1086371912: 'French Blue Floral Silky Kimono Robe',
  1086383210: 'Light Blue Paisley Short Kimono Robe',
  1086393080: 'Blue Short Silky Kimono Robe',
  777162891: 'Purple Lotus Geometric Kimono Robe',
  4587339586: 'Hot Pink Floral Long Kimono Robe',
  4587336164: 'Boho Red Knee-Length Kimono Robe',
  4587329579: 'Teal Blue Resort Floral Kimono Robe',
  4587328168: 'Green Boho Floral Resort Kimono Robe',
  691187181: 'Orange Floral Batwing Kimono Robe',
  1532652524: 'Silky Blue Batwing Short Kimono Robe',
  1532651926: 'Summer Festival Batwing Kimono Robe',
  766635144: 'Orange Faux-Silk Short Kimono Robe',
};

const consumedIds = new Set();
const products = [];
const usedHandles = new Set();

function nextHandle(preferred) {
  const base = slugify(preferred) || 'product';
  if (!usedHandles.has(base)) {
    usedHandles.add(base);
    return base;
  }
  let n = 2;
  while (usedHandles.has(`${base}-${n}`)) n++;
  const h = `${base}-${n}`;
  usedHandles.add(h);
  return h;
}

// 1. Process explicit curated groups
for (const g of CURATED_GROUPS) {
  const primary = byId.get(g.primaryId);
  if (!primary) {
    console.warn(`Missing primary listing #${g.primaryId} for ${g.title}`);
    continue;
  }
  const allIds = [g.primaryId, ...g.cloneIds];
  const groupListings = allIds.map((id) => byId.get(id)).filter(Boolean);
  for (const id of allIds) consumedIds.add(id);

  const compareMap = g.compareFromId ? buildCompareMap(byId.get(g.compareFromId)) : null;
  const {options, variants} = extractCleanVariants(primary, compareMap);
  const media = collectMedia(groupListings, g.title, 12);

  products.push({
    handle: nextHandle(g.handle),
    title: g.title,
    descriptionHtml: descriptionToHtml(cleanDescription(primary.description)),
    vendor: 'Kulayan',
    productType: g.productType,
    status: 'ACTIVE',
    tags: dedupeTags(groupListings, g.extraTags || []),
    collections: [g.collection],
    options,
    variants,
    media,
    sourceListingIds: allIds,
    groupingStrategy: g.siblingGroup ? 'sibling-link' : g.cloneIds.length ? 'merge' : 'separate',
    detectedColor: g.detectedColor,
    _siblingGroup: g.siblingGroup,
    warnings: [],
  });
}

// 2. Process all remaining unconsumed listings (unique Kimono Robes)
for (const listing of snapshot.listings) {
  if (consumedIds.has(listing.listing_id)) continue;
  consumedIds.add(listing.listing_id);

  const title =
    KIMONO_TITLE_OVERRIDES[listing.listing_id] ||
    listing.title.split(',')[0].trim();
  const {options, variants} = extractCleanVariants(listing);
  const media = collectMedia([listing], title, 10);

  products.push({
    handle: nextHandle(title),
    title,
    descriptionHtml: descriptionToHtml(cleanDescription(listing.description)),
    vendor: 'Kulayan',
    productType: 'Kimono Robes',
    status: 'ACTIVE',
    tags: dedupeTags([listing], ['kimono robe', 'bridal', 'travel robe', 'faux silk']),
    collections: ['Kimono Robes'],
    options,
    variants,
    media,
    sourceListingIds: [listing.listing_id],
    groupingStrategy: 'separate',
    warnings: [],
  });
}

// 3. Attach sibling swatch references for linked groups (e.g. Ruffle Maxi Skirts)
const bySiblingGroup = new Map();
for (const p of products) {
  if (!p._siblingGroup) continue;
  if (!bySiblingGroup.has(p._siblingGroup)) bySiblingGroup.set(p._siblingGroup, []);
  bySiblingGroup.get(p._siblingGroup).push(p);
}
for (const [, members] of bySiblingGroup.entries()) {
  const refs = members.map((m) => ({
    color: m.detectedColor || 'Default',
    handle: m.handle,
    hexCode: getHexForColor(m.detectedColor, m.media[0]?.hexCode),
    imageUrl: m.media[0]?.url,
  }));
  for (const m of members) {
    m.siblingSwatches = refs;
    delete m._siblingGroup;
  }
}

// 4. Build clean collections
const COLLECTION_ORDER = [
  {handle: 'kimono-robes', title: 'Kimono Robes'},
  {handle: 'organic-tops-and-wraps', title: 'Organic Tops & Wraps'},
  {handle: 'organic-undies', title: 'Organic Undies'},
  {handle: 'skirts-leggings-and-bridal', title: 'Skirts, Leggings & Bridal'},
];

const collections = COLLECTION_ORDER.map((c) => ({
  handle: c.handle,
  title: c.title,
  productHandles: products
    .filter((p) => p.collections.includes(c.title))
    .map((p) => p.handle),
})).filter((c) => c.productHandles.length > 0);

// 5. Index reviews by source listing ID and by Shopify product handle
const reviewsByListingId = {};
for (const r of snapshot.reviews || []) {
  const k = String(r.listing_id);
  (reviewsByListingId[k] ??= []).push(r);
}

const reviewsByHandle = {};
const allTextReviews = [];
for (const p of products) {
  const matched = p.sourceListingIds.flatMap((id) => reviewsByListingId[String(id)] || []);
  if (matched.length > 0) {
    reviewsByHandle[p.handle] = matched
      .sort((a, b) => b.created_timestamp - a.created_timestamp)
      .map((r) => ({
        rating: r.rating,
        review: r.review,
        createdAt: new Date(r.created_timestamp * 1000).toISOString(),
      }));
  }
}
for (const r of snapshot.reviews || []) {
  if (r.rating >= 4 && r.review && r.review.trim().length >= 25) {
    const owner = products.find((p) => p.sourceListingIds.includes(r.listing_id));
    allTextReviews.push({
      rating: r.rating,
      review: r.review.trim(),
      productTitle: owner?.title || null,
      productHandle: owner?.handle || null,
      createdAt: new Date(r.created_timestamp * 1000).toISOString(),
    });
  }
}

const plan = {
  generatedAt: new Date().toISOString(),
  shopName: snapshot.shop.shop_name,
  strategy: 'merge',
  summary: {
    sourceListings: snapshot.listings.length,
    plannedProducts: products.length,
    plannedVariants: products.reduce((s, p) => s + p.variants.length, 0),
    plannedCollections: collections.length,
    mergedColorFamilies: CURATED_GROUPS.filter((g) => g.cloneIds.length > 0).length,
    warningsCount: 0,
  },
  collections,
  products,
  reviewsByListingId,
};

fs.mkdirSync(path.dirname(PLAN_OUT), {recursive: true});
fs.writeFileSync(PLAN_OUT, JSON.stringify(plan, null, 2) + '\n');

fs.mkdirSync(path.dirname(REVIEWS_OUT), {recursive: true});
fs.writeFileSync(
  REVIEWS_OUT,
  JSON.stringify(
    {
      shopName: snapshot.shop.shop_name,
      reviewAverage: snapshot.shop.review_average ?? 4.84,
      reviewCount: snapshot.shop.review_count ?? 2237,
      featured: allTextReviews.slice(0, 12),
      reviewsByHandle,
    },
    null,
    2,
  ) + '\n',
);

console.log('\nCurated Kulayan Migration Plan Built!');
console.log('-------------------------------------');
console.log(`Source Etsy listings: ${plan.summary.sourceListings}`);
console.log(`Curated products:     ${plan.summary.plannedProducts}`);
console.log(`Total variants:       ${plan.summary.plannedVariants}`);
console.log(`Total units in stock: ${products.reduce((s, p) => s + p.variants.reduce((vs, v) => vs + v.quantity, 0), 0)}`);
console.log(`Collections:`);
for (const c of collections) {
  console.log(`  - ${c.title} (${c.handle}): ${c.productHandles.length} products`);
}
console.log(`Reviews exported:     ${allTextReviews.length} featured text reviews (of ${snapshot.shop.review_count} total)`);
