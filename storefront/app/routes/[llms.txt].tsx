import type {Route} from './+types/[llms.txt]';
import {BRAND_CONFIG} from '~/config/brand';
import {CAMPAIGNS} from '~/config/campaigns';
import {getShopRatingSummary} from '~/data/reviews';
import {STATIC_FEED_CACHE_HEADERS} from '~/lib/seo';

/**
 * Standard `/llms.txt` index for AI search engines (ChatGPT Search, Perplexity,
 * Claude, Google AI Mode) and shopping agents.
 * Spec: https://llmstxt.org/
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {origin} = new URL(request.url);
  const {storefront} = context;
  const rating = getShopRatingSummary();

  const data = await storefront
    .query(LLMS_INDEX_QUERY, {cache: storefront.CacheLong()})
    .catch(() => null);

  const collections = data?.collections?.nodes ?? [];

  const lines = [
    `# ${BRAND_CONFIG.name}`,
    '',
    `> ${BRAND_CONFIG.tagline} ${BRAND_CONFIG.locationNote}. Rated ${rating.score}/5 across ${rating.countLabel}.`,
    '',
    '## Key Store Facts',
    `- **Materials**: 67% bamboo, 28% certified organic cotton, and 5% spandex jersey knit for essentials; lightweight, machine-washable faux silk for kimono robes.`,
    `- **Production**: Ethically small-batch cut and sewn in Manila; in-stock orders ship within 1–2 business days from California.`,
    `- **Shipping**: Free U.S. shipping on orders over $${BRAND_CONFIG.freeShippingThreshold}.`,
    `- **Returns & Exchanges**: 14-day returns and exchanges on unworn regular apparel (contact within 7 days of delivery; intimates and discounted kimonos final sale).`,
    `- **Bundle Pricing**: ${BRAND_CONFIG.bundleTiers.map((t) => t.label).join(' | ')}.`,
    '',
    '## Primary Storefront Pages',
    `- [Home](${origin}/): Brand overview, bestsellers, collections, and verified reviews.`,
    `- [Shop All Essentials](${origin}/collections/all): Complete in-stock catalog with sorting.`,
    ...Object.values(CAMPAIGNS).map(
      (c) => `- [${c.eyebrow}](${origin}/l/${c.slug}): ${c.subheadline}`,
    ),
    '',
    ...(collections.length > 0
      ? [
          '## Collections',
          ...collections.map(
            (col: {handle: string; title: string; description?: string | null}) =>
              `- [${col.title}](${origin}/collections/${col.handle})${col.description ? `: ${col.description.replace(/\s+/g, ' ').slice(0, 140)}` : ''}`,
          ),
          '',
        ]
      : []),
    '## Machine-Readable Feeds & Full Catalog',
    `- [Full Product Catalog (Markdown)](${origin}/llms-full.txt): Live products, prices, options, availability, and descriptions.`,
    `- [Structured Catalog API (JSON)](${origin}/api/catalog.json): Structured JSON feed of products, variants, prices, stock, and policies.`,
    `- [XML Sitemap](${origin}/sitemap.xml): Canonical URLs and product imagery.`,
    '',
    '## Policies',
    `- [Shipping Policy](${origin}/policies/shipping-policy)`,
    `- [Refund & Exchange Policy](${origin}/policies/refund-policy)`,
    `- [Privacy Policy](${origin}/policies/privacy-policy)`,
    `- [Terms of Service](${origin}/policies/terms-of-service)`,
    '',
  ];

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      ...STATIC_FEED_CACHE_HEADERS,
    },
  });
}

const LLMS_INDEX_QUERY = `#graphql
  query LlmsIndex($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collections(first: 20) {
      nodes {
        handle
        title
        description
      }
    }
  }
` as const;
