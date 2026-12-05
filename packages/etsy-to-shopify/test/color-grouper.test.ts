import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMigrationPlan,
  descriptionToHtml,
  extractColorFromTitle,
} from '../src/planner/color-grouper.js';
import type { EtsyListingFull, EtsySnapshot } from '../src/types.js';

function makeMockListing(overrides: Partial<EtsyListingFull>): EtsyListingFull {
  const id = overrides.listing_id ?? 1001;
  return {
    listing_id: id,
    title: overrides.title ?? 'Organic Cotton Boybrief in Sage Green',
    description:
      overrides.description ??
      'Ultra-soft organic cotton and bamboo blend.\n\n- Breathable\n- Ethically made',
    state: 'active',
    quantity: 10,
    shop_section_id: 55,
    tags: ['organic cotton', 'bamboo underwear'],
    materials: ['organic cotton', 'bamboo'],
    price: { amount: 2400, divisor: 100, currency_code: 'USD' },
    images: overrides.images ?? [
      {
        listing_image_id: id * 10,
        rank: 1,
        url_fullxfull: `https://i.etsystatic.com/example/${id}-1.jpg`,
      },
    ],
    inventory: overrides.inventory ?? {
      products: [
        {
          product_id: id * 100 + 1,
          sku: `SKU-${id}-S`,
          is_deleted: false,
          offerings: [
            {
              offering_id: 1,
              quantity: 3,
              is_enabled: true,
              price: { amount: 2400, divisor: 100, currency_code: 'USD' },
            },
          ],
          property_values: [
            {
              property_id: 100,
              property_name: 'Size',
              value_ids: [1],
              values: ['Small'],
            },
          ],
        },
        {
          product_id: id * 100 + 2,
          sku: `SKU-${id}-M`,
          is_deleted: false,
          offerings: [
            {
              offering_id: 2,
              quantity: 7,
              is_enabled: true,
              price: { amount: 2400, divisor: 100, currency_code: 'USD' },
            },
          ],
          property_values: [
            {
              property_id: 100,
              property_name: 'Size',
              value_ids: [2],
              values: ['Medium'],
            },
          ],
        },
      ],
      price_on_property: [],
      quantity_on_property: [100],
      sku_on_property: [100],
    },
    inventoryGranularity: 'variant-level',
    ...overrides,
  };
}

test('extractColorFromTitle detects trailing, dash, and leading colors', () => {
  const r1 = extractColorFromTitle(
    'Organic Cotton Boybrief in Sage Green | Eco Friendly Underwear',
  );
  assert.equal(r1.color, 'Sage Green');
  assert.equal(r1.baseTitle, 'Organic Cotton Boybrief');

  const r2 = extractColorFromTitle('Bamboo Wrap Top - Dusty Rose');
  assert.equal(r2.color, 'Dusty Rose');
  assert.equal(r2.baseTitle, 'Bamboo Wrap Top');

  const r3 = extractColorFromTitle('Black Organic Cotton Thong');
  assert.equal(r3.color, 'Black');
  assert.equal(r3.baseTitle, 'Organic Cotton Thong');

  const r4 = extractColorFromTitle('Organic Bamboo Robe (Dusty Rose)');
  assert.equal(r4.color, 'Dusty Rose');
  assert.equal(r4.baseTitle, 'Organic Bamboo Robe');

  const r5 = extractColorFromTitle('Organic Cotton Boybrief / Terracotta');
  assert.equal(r5.color, 'Terracotta');
  assert.equal(r5.baseTitle, 'Organic Cotton Boybrief');
});

test('buildMigrationPlan skips disabled Etsy variant offerings', () => {
  const snapshot: EtsySnapshot = {
    pulledAt: new Date().toISOString(),
    source: 'etsy-api-v3',
    shop: {shop_id: 42, shop_name: 'Kulayan'},
    sections: [],
    listings: [
      makeMockListing({
        listing_id: 3001,
        title: 'Organic Bamboo Cami',
        inventory: {
          products: [
            {
              product_id: 1,
              sku: 'CAMI-S',
              is_deleted: false,
              offerings: [
                {
                  offering_id: 1,
                  quantity: 4,
                  is_enabled: true,
                  price: {amount: 3200, divisor: 100, currency_code: 'USD'},
                },
              ],
              property_values: [
                {property_id: 100, property_name: 'Size', value_ids: [1], values: ['Small']},
              ],
            },
            {
              product_id: 2,
              sku: 'CAMI-XXL-DISABLED',
              is_deleted: false,
              offerings: [
                {
                  offering_id: 2,
                  quantity: 0,
                  is_enabled: false,
                  price: {amount: 3200, divisor: 100, currency_code: 'USD'},
                },
              ],
              property_values: [
                {property_id: 100, property_name: 'Size', value_ids: [2], values: ['XXL']},
              ],
            },
          ],
          price_on_property: [],
          quantity_on_property: [100],
          sku_on_property: [100],
        },
      }),
    ],
    reviews: [],
  };

  const plan = buildMigrationPlan(snapshot);
  assert.equal(plan.products[0].variants.length, 1);
  assert.equal(plan.products[0].variants[0].sku, 'CAMI-S');
});

test('buildMigrationPlan merges separate-listing color variants into one Shopify product', () => {
  const snapshot: EtsySnapshot = {
    pulledAt: new Date().toISOString(),
    source: 'etsy-api-v3',
    shop: { shop_id: 42, shop_name: 'Kulayan', review_average: 4.9, review_count: 120 },
    sections: [
      {
        shop_section_id: 55,
        title: 'Undies',
        rank: 1,
        active_listing_count: 2,
      },
    ],
    listings: [
      makeMockListing({
        listing_id: 1001,
        title: 'Organic Cotton Boybrief in Sage Green | Eco Friendly',
      }),
      makeMockListing({
        listing_id: 1002,
        title: 'Organic Cotton Boybrief in Black | Eco Friendly',
      }),
    ],
    reviews: [
      {
        listing_id: 1001,
        rating: 5,
        review: 'So comfortable!',
        created_timestamp: 1700000000,
      },
    ],
  };

  const plan = buildMigrationPlan(snapshot, { strategy: 'merge' });
  assert.equal(plan.summary.sourceListings, 2);
  assert.equal(plan.summary.plannedProducts, 1);
  assert.equal(plan.summary.plannedVariants, 4);
  assert.equal(plan.summary.mergedColorFamilies, 1);

  const product = plan.products[0];
  assert.equal(product.title, 'Organic Cotton Boybrief');
  assert.equal(product.handle, 'organic-cotton-boybrief');
  assert.deepEqual(
    product.options.map((o) => o.name),
    ['Color', 'Size'],
  );
  assert.deepEqual(product.options[0].values, ['Sage Green', 'Black']);
  assert.deepEqual(product.options[1].values, ['Small', 'Medium']);
  assert.equal(product.media.length, 2);
  assert.equal(
    product.variants.find(
      (v) =>
        v.optionValues[0].name === 'Sage Green' &&
        v.optionValues[1].name === 'Medium',
    )?.quantity,
    7,
  );
  assert.equal(plan.collections.length, 1);
  assert.equal(plan.collections[0].title, 'Undies');
});

test('buildMigrationPlan supports sibling-link strategy with color swatch refs', () => {
  const snapshot: EtsySnapshot = {
    pulledAt: new Date().toISOString(),
    source: 'etsy-api-v3',
    shop: { shop_id: 42, shop_name: 'Kulayan' },
    sections: [{ shop_section_id: 55, title: 'Robes', rank: 1, active_listing_count: 2 }],
    listings: [
      makeMockListing({ listing_id: 2001, title: 'Bridal Bamboo Robe - Ivory' }),
      makeMockListing({ listing_id: 2002, title: 'Bridal Bamboo Robe - Blush' }),
    ],
    reviews: [],
  };

  const plan = buildMigrationPlan(snapshot, { strategy: 'sibling-link' });
  assert.equal(plan.summary.plannedProducts, 2);
  assert.equal(plan.products[0].groupingStrategy, 'sibling-link');
  assert.equal(plan.products[0].siblingSwatches?.length, 2);
  assert.deepEqual(
    plan.products[0].siblingSwatches?.map((s) => s.color),
    ['Ivory', 'Blush'],
  );
});

test('descriptionToHtml converts paragraphs and bullet lists cleanly', () => {
  const html = descriptionToHtml('Soft organic cotton.\n\n- Handmade\n- Breathable');
  assert.equal(
    html,
    '<p>Soft organic cotton.</p>\n<ul><li>Handmade</li><li>Breathable</li></ul>',
  );
});
