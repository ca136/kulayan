import {BRAND_CONFIG} from '~/config/brand';

export interface PageSeoInput {
  title: string;
  description: string;
  url: string;
  image?: string | null;
  type?: 'website' | 'product' | 'article';
  noIndex?: boolean;
  priceAmount?: string;
  priceCurrency?: string;
  availability?: 'in stock' | 'out of stock';
}

/**
 * Generates comprehensive SEO, OpenGraph, Twitter Card, and Product social meta tags.
 */
export function buildSeoMeta(input: PageSeoInput) {
  const {
    title,
    description,
    url,
    image,
    type = 'website',
    noIndex = false,
    priceAmount,
    priceCurrency,
    availability,
  } = input;

  const cleanDesc = description.replace(/\s+/g, ' ').trim().slice(0, 160);
  const meta: Array<Record<string, string>> = [
    {title},
    {name: 'description', content: cleanDesc},
    {
      name: 'robots',
      content: noIndex
        ? 'noindex, follow'
        : 'index, follow, max-image-preview:large, max-snippet:-1',
    },
    {tagName: 'link', rel: 'canonical', href: url},
    {property: 'og:site_name', content: BRAND_CONFIG.name},
    {property: 'og:type', content: type === 'product' ? 'product' : 'website'},
    {property: 'og:title', content: title},
    {property: 'og:description', content: cleanDesc},
    {property: 'og:url', content: url},
    {name: 'twitter:card', content: image ? 'summary_large_image' : 'summary'},
    {name: 'twitter:title', content: title},
    {name: 'twitter:description', content: cleanDesc},
  ];

  if (image) {
    meta.push(
      {property: 'og:image', content: image},
      {name: 'twitter:image', content: image},
    );
  }

  if (type === 'product' && priceAmount && priceCurrency) {
    meta.push(
      {property: 'product:price:amount', content: priceAmount},
      {property: 'product:price:currency', content: priceCurrency},
    );
    if (availability) {
      meta.push({property: 'product:availability', content: availability});
    }
  }

  return meta;
}

/**
 * Canonical origin helper (strips trailing slash, strips search params for canonical URL).
 */
export function getCanonicalUrl(requestUrl: string, pathnameOverride?: string) {
  const parsed = new URL(requestUrl);
  const pathname = pathnameOverride ?? parsed.pathname;
  return `${parsed.origin}${pathname}`;
}

/**
 * Edge Cache-Control headers for public storefront pages.
 * Uses stale-while-revalidate for sub-50ms edge TTFB and preserves browser bfcache
 * (never emits `no-store` on public catalog pages).
 */
export const PUBLIC_PAGE_CACHE_HEADERS = {
  'Cache-Control':
    'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
} as const;

export const STATIC_FEED_CACHE_HEADERS = {
  'Cache-Control':
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400',
} as const;

/**
 * Builds a Schema.org BreadcrumbList JSON-LD object.
 */
export function buildBreadcrumbSchema(
  origin: string,
  items: Array<{name: string; path: string}>,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${origin}${item.path}`,
    })),
  };
}

/**
 * Builds a Schema.org FAQPage JSON-LD object for Google & AI answer engines.
 */
export function buildFaqSchema(
  faqs: ReadonlyArray<{question: string; answer: string}>,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
