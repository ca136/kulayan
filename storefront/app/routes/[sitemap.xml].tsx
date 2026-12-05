import type {Route} from './+types/[sitemap.xml]';
import {CAMPAIGNS} from '~/config/campaigns';
import {STATIC_FEED_CACHE_HEADERS} from '~/lib/seo';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  image?: string | null;
}

export async function loader({request, context}: Route.LoaderArgs) {
  const {origin} = new URL(request.url);
  const {storefront} = context;

  const data = await storefront.query(SITEMAP_QUERY, {
    cache: storefront.CacheLong(),
  });

  const entries: SitemapEntry[] = [
    {loc: `${origin}/`, changefreq: 'daily', priority: '1.0'},
    {loc: `${origin}/collections`, changefreq: 'weekly', priority: '0.8'},
    {loc: `${origin}/collections/all`, changefreq: 'daily', priority: '0.9'},
    ...Object.keys(CAMPAIGNS).map((slug) => ({
      loc: `${origin}/l/${slug}`,
      changefreq: 'weekly' as const,
      priority: '0.9',
    })),
  ];

  for (const col of data.collections.nodes) {
    entries.push({
      loc: `${origin}/collections/${col.handle}`,
      lastmod: col.updatedAt,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const prod of data.products.nodes) {
    entries.push({
      loc: `${origin}/products/${prod.handle}`,
      lastmod: prod.updatedAt,
      changefreq: 'daily',
      priority: '0.9',
      image: prod.featuredImage?.url,
    });
  }

  for (const page of data.pages.nodes) {
    entries.push({
      loc: `${origin}/pages/${page.handle}`,
      lastmod: page.updatedAt,
      changefreq: 'monthly',
      priority: '0.5',
    });
  }

  const urlsXml = entries
    .map((entry) => {
      const parts = [
        `<loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '',
        `<changefreq>${entry.changefreq}</changefreq>`,
        `<priority>${entry.priority}</priority>`,
        entry.image
          ? `<image:image><image:loc>${escapeXml(entry.image)}</image:loc></image:image>`
          : '',
      ].filter(Boolean);
      return `  <url>${parts.join('')}</url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlsXml}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      ...STATIC_FEED_CACHE_HEADERS,
    },
  });
}

const SITEMAP_QUERY = `#graphql
  query SitemapData($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 250, sortKey: UPDATED_AT, reverse: true) {
      nodes {
        handle
        updatedAt
        featuredImage {
          url
        }
      }
    }
    collections(first: 100) {
      nodes {
        handle
        updatedAt
      }
    }
    pages(first: 50) {
      nodes {
        handle
        updatedAt
      }
    }
  }
` as const;
