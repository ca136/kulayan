import {Form, useLoaderData} from 'react-router';
import type {Route} from './+types/search';
import {BRAND_CONFIG} from '~/config/brand';
import {ProductCard, type ProductCardData} from '~/components/ProductCard';
import {buildSeoMeta, getCanonicalUrl} from '~/lib/seo';

export const meta: Route.MetaFunction = ({data}) => {
  const q = data?.term ? `“${data.term}”` : 'Search';
  return buildSeoMeta({
    title: `${q} — ${BRAND_CONFIG.name}`,
    description: `Search ${BRAND_CONFIG.name} organic bamboo & cotton essentials.`,
    url: data?.canonicalUrl ?? '/search',
    noIndex: true,
  });
};

export async function loader({request, context}: Route.LoaderArgs) {
  const url = new URL(request.url);
  const term = (url.searchParams.get('q') || '').trim();
  const canonicalUrl = getCanonicalUrl(request.url, '/search');
  const {storefront} = context;

  if (!term) {
    return {term: '', products: [] as ProductCardData[], canonicalUrl};
  }

  const data = await storefront.query(SEARCH_PRODUCTS_QUERY, {
    variables: {query: term},
    cache: storefront.CacheShort(),
  });

  return {
    term,
    products: (data.search.nodes ?? []) as ProductCardData[],
    canonicalUrl,
  };
}

export default function SearchPage() {
  const {term, products} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Catalog Search
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-ink">
          {term ? `Results for “${term}”` : 'Search Essentials'}
        </h1>

        <Form method="get" className="mt-6 flex gap-2.5">
          <label htmlFor="page-search-input" className="sr-only">
            Search query
          </label>
          <input
            id="page-search-input"
            name="q"
            type="search"
            defaultValue={term}
            placeholder="Search kimono robes, bamboo, boybriefs, bridal..."
            className="flex-1 rounded-full border border-border-strong bg-surface px-5 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-full bg-ink px-6 py-3 text-sm font-semibold text-surface transition hover:bg-accent"
          >
            Search
          </button>
        </Form>
      </div>

      {term && products.length === 0 && (
        <p className="mt-12 text-sm text-ink-muted">
          No items matched &ldquo;{term}&rdquo;. Try another keyword like
          &ldquo;kimono&rdquo;, &ldquo;bamboo&rdquo;, or &ldquo;cotton&rdquo;.
        </p>
      )}

      {products.length > 0 && (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

const SEARCH_PRODUCTS_QUERY = `#graphql
  query SearchProducts(
    $query: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    search(query: $query, first: 24, types: [PRODUCT]) {
      nodes {
        ... on Product {
          id
          title
          handle
          availableForSale
          priceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          compareAtPriceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          featuredImage {
            id
            url
            altText
            width
            height
          }
          images(first: 2) {
            nodes {
              id
              url
              altText
              width
              height
            }
          }
          options {
            name
            optionValues {
              name
            }
          }
          variants(first: 60) {
            nodes {
              id
              title
              availableForSale
              image {
                id
                url
                altText
                width
                height
              }
              selectedOptions {
                name
                value
              }
            }
          }
        }
      }
    }
  }
` as const;
