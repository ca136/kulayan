import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/pages.$handle';
import {BRAND_CONFIG} from '~/config/brand';
import {
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

export const meta: Route.MetaFunction = ({data}) => {
  return buildSeoMeta({
    title: `${data?.page?.seo?.title || data?.page?.title || 'Page'} — ${BRAND_CONFIG.name}`,
    description: data?.page?.seo?.description || BRAND_CONFIG.tagline,
    url: data?.canonicalUrl ?? '/',
  });
};

export async function loader({params, request, context}: Route.LoaderArgs) {
  if (!params.handle) {
    throw new Response('Missing page handle', {status: 400});
  }

  const {storefront} = context;
  const {page} = await storefront.query(CMS_PAGE_QUERY, {
    variables: {handle: params.handle},
    cache: storefront.CacheShort(),
  });

  if (!page) {
    throw new Response('Page not found', {status: 404});
  }

  return {page, canonicalUrl: getCanonicalUrl(request.url)};
}

export default function CmsPage() {
  const {page} = useLoaderData<typeof loader>();

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="text-xs font-medium text-ink-muted hover:text-ink"
      >
        ← Back to {BRAND_CONFIG.name}
      </Link>
      <h1 className="mt-4 font-serif text-4xl font-semibold text-ink sm:text-5xl">
        {page.title}
      </h1>
      <div
        className="product-prose mt-8 text-base leading-relaxed"
        dangerouslySetInnerHTML={{__html: page.body}}
      />
    </article>
  );
}

const CMS_PAGE_QUERY = `#graphql
  query CmsPage(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(language: $language, country: $country) {
    page(handle: $handle) {
      id
      title
      body
      seo {
        title
        description
      }
    }
  }
` as const;
