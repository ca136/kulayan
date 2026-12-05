import type {Route} from './+types/api.catalog[.]json';
import {BRAND_CONFIG} from '~/config/brand';
import {CAMPAIGNS} from '~/config/campaigns';
import {getShopRatingSummary} from '~/data/reviews';
import {STATIC_FEED_CACHE_HEADERS} from '~/lib/seo';

/**
 * `/api/catalog.json` — Clean, structured JSON commerce feed for AI shopping agents,
 * MCP integrations, and search indexers.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {origin} = new URL(request.url);
  const {storefront} = context;

  const data = await storefront.query(CATALOG_FEED_QUERY, {
    cache: storefront.CacheShort(),
  });

  const payload = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    store: {
      name: BRAND_CONFIG.name,
      url: origin,
      tagline: BRAND_CONFIG.tagline,
      originNote: BRAND_CONFIG.locationNote,
      rating: getShopRatingSummary(),
      shipping: {
        freeThresholdUsd: BRAND_CONFIG.freeShippingThreshold,
        dispatchWindow: '1-2 business days from California',
      },
      returns: {
        windowDays: 14,
        policyUrl: `${origin}/policies/refund-policy`,
      },
      bundleTiers: BRAND_CONFIG.bundleTiers,
      sizeGuide: BRAND_CONFIG.sizeGuide,
    },
    campaigns: Object.values(CAMPAIGNS).map((c) => ({
      slug: c.slug,
      url: `${origin}/l/${c.slug}`,
      title: c.eyebrow,
      headline: c.headline,
      packages: c.packages.map((p) => ({
        name: p.name,
        subtitle: p.subtitle,
        itemCount: p.itemCount,
        savingsLabel: p.savingsLabel,
      })),
    })),
    collections: data.collections.nodes.map((c: any) => ({
      handle: c.handle,
      title: c.title,
      url: `${origin}/collections/${c.handle}`,
      description: c.description || null,
    })),
    products: data.products.nodes.map((p: any) => ({
      handle: p.handle,
      title: p.title,
      url: `${origin}/products/${p.handle}`,
      vendor: p.vendor,
      productType: p.productType || null,
      availableForSale: p.availableForSale,
      totalInventory: p.totalInventory ?? null,
      description: (p.description || '').replace(/\s+/g, ' ').trim(),
      image: p.featuredImage?.url ?? null,
      priceRange: {
        min: p.priceRange.minVariantPrice,
        max: p.priceRange.maxVariantPrice,
      },
      options: p.options.map((o: any) => ({
        name: o.name,
        values: o.optionValues.map((v: any) => v.name),
      })),
      variants: p.variants.nodes.map((v: any) => ({
        id: v.id,
        title: v.title,
        sku: v.sku || null,
        availableForSale: v.availableForSale,
        quantityAvailable: v.quantityAvailable ?? null,
        price: v.price,
      })),
    })),
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      ...STATIC_FEED_CACHE_HEADERS,
    },
  });
}

const CATALOG_FEED_QUERY = `#graphql
  query CatalogJsonFeed($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collections(first: 25) {
      nodes {
        handle
        title
        description
      }
    }
    products(first: 100, sortKey: BEST_SELLING) {
      nodes {
        handle
        title
        vendor
        productType
        description
        availableForSale
        totalInventory
        featuredImage {
          url
        }
        priceRange {
          minVariantPrice {
            amount
            currencyCode
          }
          maxVariantPrice {
            amount
            currencyCode
          }
        }
        options {
          name
          optionValues {
            name
          }
        }
        variants(first: 100) {
          nodes {
            id
            title
            sku
            availableForSale
            quantityAvailable
            price {
              amount
              currencyCode
            }
          }
        }
      }
    }
  }
` as const;
