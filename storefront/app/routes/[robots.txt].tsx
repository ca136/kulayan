import type {Route} from './+types/[robots.txt]';

/**
 * Search-engine and AI-crawler-friendly robots.txt.
 * Explicitly allows search & AI discovery crawlers (OAI-SearchBot, ChatGPT-User,
 * PerplexityBot, ClaudeBot, Google-Extended, Applebot-Extended) to index public
 * product, collection, campaign, and llms.txt endpoints while keeping transactional
 * routes out of crawlers.
 */
export function loader({request}: Route.LoaderArgs) {
  const {origin} = new URL(request.url);
  const disallowed = [
    'Disallow: /admin',
    'Disallow: /cart',
    'Disallow: /orders',
    'Disallow: /checkouts/',
    'Disallow: /checkout',
    'Disallow: /account',
    'Disallow: /search',
  ];

  const aiCrawlers = [
    'OAI-SearchBot',
    'ChatGPT-User',
    'PerplexityBot',
    'ClaudeBot',
    'Google-Extended',
    'Applebot-Extended',
  ];

  const blocks = [
    ['User-agent: *', 'Allow: /', ...disallowed].join('\n'),
    ...aiCrawlers.map((bot) =>
      [
        `User-agent: ${bot}`,
        'Allow: /',
        'Allow: /llms.txt',
        'Allow: /llms-full.txt',
        'Allow: /api/catalog.json',
        ...disallowed,
      ].join('\n'),
    ),
    `Sitemap: ${origin}/sitemap.xml`,
    `# AI & Agentic Discovery: ${origin}/llms.txt`,
  ];

  return new Response(blocks.join('\n\n') + '\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
