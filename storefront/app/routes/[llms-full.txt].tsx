import type {Route} from './+types/[llms-full.txt]';
import {BRAND_CONFIG} from '~/config/brand';
import {CAMPAIGNS} from '~/config/campaigns';
import {getShopRatingSummary} from '~/data/reviews';
import {STATIC_FEED_CACHE_HEADERS} from '~/lib/seo';

/**
 * `/llms-full.txt` — Live, comprehensive Markdown catalog feed for LLMs,
 * AI shopping assistants, and answer engines.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {origin} = new URL(request.url);
  const {storefront} = context;
  const rating = getShopRatingSummary();

  const data = await storefront.query(LLMS_FULL_CATALOG_QUERY, {
    cache: storefront.CacheShort(),
  });

  const sections: string[] = [
    `# ${BRAND_CONFIG.name} — Complete Product Catalog & Buying Guide`,
    '',
    `> ${BRAND_CONFIG.tagline}`,
    `> ${BRAND_CONFIG.locationNote} | Rating: ${rating.score}/5 (${rating.countLabel})`,
    `> Free U.S. shipping over $${BRAND_CONFIG.freeShippingThreshold} | 14-day returns & exchanges on unworn regular apparel | Bundle savings: ${BRAND_CONFIG.bundleTiers.map((t) => t.label).join(', ')}`,
    '',
    '## Size Guide (Inches)',
    '| Size | US | Bust | Waist | Hip |',
    '| --- | --- | --- | --- | --- |',
    ...BRAND_CONFIG.sizeGuide.rows.map(
      (r) => `| ${r.size} | ${r.us} | ${r.bust} | ${r.waist} | ${r.hip} |`,
    ),
    '',
    '## Curated Packages & Landing Pages',
    ...Object.values(CAMPAIGNS).flatMap((c) => [
      `### ${c.eyebrow} (${origin}/l/${c.slug})`,
      c.subheadline,
      ...c.packages.map(
        (p) => `- **${p.name}** (${p.subtitle}) — ${p.savingsLabel}`,
      ),
      '',
    ]),
    '## Live Product Catalog',
    '',
  ];

  for (const prod of data.products.nodes) {
    const min = prod.priceRange.minVariantPrice;
    const max = prod.priceRange.maxVariantPrice;
    const priceStr =
      min.amount === max.amount
        ? `${min.amount} ${min.currencyCode}`
        : `${min.amount}–${max.amount} ${min.currencyCode}`;

    const opts = prod.options
      .filter(
        (o: {name: string; optionValues: Array<{name: string}>}) =>
          !(o.name === 'Title' && o.optionValues[0]?.name === 'Default Title'),
      )
      .map(
        (o: {name: string; optionValues: Array<{name: string}>}) =>
          `${o.name}: ${o.optionValues.map((v) => v.name).join(', ')}`,
      )
      .join(' | ');

    const cleanDesc = (prod.description || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);

    sections.push(
      `### ${prod.title}`,
      `- **URL**: ${origin}/products/${prod.handle}`,
      `- **Price**: ${priceStr}`,
      `- **Availability**: ${prod.availableForSale ? 'In Stock' : 'Sold Out'}`,
      ...(opts ? [`- **Options**: ${opts}`] : []),
      ...(cleanDesc ? [`- **Summary**: ${cleanDesc}`] : []),
      '',
    );
  }

  sections.push(
    '## Frequently Asked Questions',
    ...BRAND_CONFIG.faqs.flatMap((faq) => [
      `### ${faq.question}`,
      faq.answer,
      '',
    ]),
  );

  return new Response(sections.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      ...STATIC_FEED_CACHE_HEADERS,
    },
  });
}

const LLMS_FULL_CATALOG_QUERY = `#graphql
  query LlmsFullCatalog($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 100, sortKey: BEST_SELLING) {
      nodes {
        id
        handle
        title
        description
        availableForSale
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
      }
    }
  }
` as const;
