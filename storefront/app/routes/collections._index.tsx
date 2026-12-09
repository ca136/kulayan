import {Image} from '@shopify/hydrogen';
import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/collections._index';
import {BRAND_CONFIG} from '~/config/brand';
import {
  buildBreadcrumbSchema,
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';
import {JsonLd} from '~/components/JsonLd';

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

export const meta: Route.MetaFunction = ({data}) => {
  return buildSeoMeta({
    title: `Collections — ${BRAND_CONFIG.name}`,
    description: `Browse ${BRAND_CONFIG.name} organic bamboo & cotton collections. ${BRAND_CONFIG.tagline}`,
    url: data?.canonicalUrl ?? '/collections',
  });
};

export async function loader({request, context}: Route.LoaderArgs) {
  const {storefront} = context;
  const data = await storefront.query(ALL_COLLECTIONS_QUERY, {
    cache: storefront.CacheShort(),
  });
  return {
    collections: data.collections.nodes.filter(
      (c: any) => c.handle !== 'frontpage',
    ),
    origin: new URL(request.url).origin,
    canonicalUrl: getCanonicalUrl(request.url),
  };
}

export default function CollectionsIndexPage() {
  const {collections, origin} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd
        data={buildBreadcrumbSchema(origin, [
          {name: 'Home', path: '/'},
          {name: 'Collections', path: '/collections'},
        ])}
      />
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Curated Wardrobe
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          Collections
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Explore our small-batch organic bamboo essentials and silky kimono
          robes by category, or jump straight to bridal and mix-and-match
          bundles.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map((collection: any, idx: number) => {
          const coverImage =
            collection.image ??
            collection.products?.nodes?.[0]?.featuredImage ??
            null;
          return (
            <Link
              key={collection.id}
              to={`/collections/${collection.handle}`}
              prefetch="intent"
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-surface ring-1 ring-border/75"
            >
              {coverImage ? (
                <Image
                  data={coverImage}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  loading={idx < 3 ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-linen" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <h2 className="font-serif text-2xl font-semibold text-surface">
                  {collection.title}
                </h2>
                {collection.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-canvas/85">
                    {collection.description}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

const ALL_COLLECTIONS_QUERY = `#graphql
  query AllCollections($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collections(first: 24) {
      nodes {
        id
        title
        handle
        description
        image {
          id
          url
          altText
          width
          height
        }
        products(first: 1) {
          nodes {
            featuredImage {
              id
              url
              altText
              width
              height
            }
          }
        }
      }
    }
  }
` as const;
