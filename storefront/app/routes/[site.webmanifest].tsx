import {BRAND_CONFIG} from '~/config/brand';
import {STATIC_FEED_CACHE_HEADERS} from '~/lib/seo';

export function loader() {
  const manifest = {
    name: `${BRAND_CONFIG.name} — Organic Bamboo & Cotton Essentials`,
    short_name: BRAND_CONFIG.name,
    description: BRAND_CONFIG.tagline,
    start_url: '/',
    display: 'standalone',
    background_color: '#fcfbf9',
    theme_color: '#7a3b5e',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      ...STATIC_FEED_CACHE_HEADERS,
    },
  });
}
