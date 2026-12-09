import {Link, useLoaderData, useSearchParams} from 'react-router';
import type {Route} from './+types/collections.$handle';
import {BRAND_CONFIG} from '~/config/brand';
import {ProductCard, type ProductCardData} from '~/components/ProductCard';
import {JsonLd} from '~/components/JsonLd';
import {
  buildBreadcrumbSchema,
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

export const meta: Route.MetaFunction = ({data}) => {
  const title = data?.title ?? 'Collection';
  return buildSeoMeta({
    title: `${title} — ${BRAND_CONFIG.name}`,
    description: data?.description || BRAND_CONFIG.tagline,
    url: data?.canonicalUrl ?? '/collections/all',
    image: data?.products?.[0]?.featuredImage?.url,
  });
};

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export async function loader({params, request, context}: Route.LoaderArgs) {
  const {handle} = params;
  const {storefront} = context;
  const url = new URL(request.url);
  const sort = (url.searchParams.get('sort') as SortKey) || 'featured';

  if (!handle || handle === 'all') {
    const sortMap = {
      featured: {sortKey: 'BEST_SELLING' as const, reverse: false},
      'price-asc': {sortKey: 'PRICE' as const, reverse: false},
      'price-desc': {sortKey: 'PRICE' as const, reverse: true},
      newest: {sortKey: 'CREATED_AT' as const, reverse: true},
    };
    const {sortKey, reverse} = sortMap[sort] ?? sortMap.featured;

    const data = await storefront.query(ALL_PRODUCTS_COLLECTION_QUERY, {
      variables: {sortKey, reverse},
      cache: storefront.CacheShort(),
    });

    return {
      handle: 'all',
      title: 'Shop All Essentials',
      description: BRAND_CONFIG.tagline,
      products: data.products.nodes as ProductCardData[],
      sort,
      origin: url.origin,
      canonicalUrl: getCanonicalUrl(request.url, '/collections/all'),
    };
  }

  const colSortMap = {
    featured: {sortKey: 'COLLECTION_DEFAULT' as const, reverse: false},
    'price-asc': {sortKey: 'PRICE' as const, reverse: false},
    'price-desc': {sortKey: 'PRICE' as const, reverse: true},
    newest: {sortKey: 'CREATED' as const, reverse: true},
  };
  const {sortKey, reverse} = colSortMap[sort] ?? colSortMap.featured;

  const data = await storefront.query(COLLECTION_BY_HANDLE_QUERY, {
    variables: {handle, sortKey, reverse},
    cache: storefront.CacheShort(),
  });

  if (!data.collection) {
    throw new Response('Collection not found', {status: 404});
  }

  return {
    handle: data.collection.handle,
    title: data.collection.title,
    description: data.collection.description,
    products: data.collection.products.nodes as ProductCardData[],
    sort,
    origin: url.origin,
    canonicalUrl: getCanonicalUrl(request.url, `/collections/${data.collection.handle}`),
  };
}

export default function CollectionPage() {
  const {handle, title, description, products, sort, origin, canonicalUrl} =
    useLoaderData<typeof loader>();
  const [, setSearchParams] = useSearchParams();

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description: description || BRAND_CONFIG.tagline,
    url: canonicalUrl,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.slice(0, 24).map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${origin}/products/${p.handle}`,
        name: p.title,
      })),
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={collectionSchema} />
      <JsonLd
        data={buildBreadcrumbSchema(origin, [
          {name: 'Home', path: '/'},
          {name: 'Collections', path: '/collections'},
          {name: title, path: `/collections/${handle}`},
        ])}
      />
      <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
        <Link to="/" className="hover:text-ink">
          Home
        </Link>
        <span className="mx-2">/</span>
        <Link to="/collections" className="hover:text-ink">
          Collections
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{title}</span>
      </nav>

      <div className="mt-4 flex flex-col justify-between gap-6 border-b border-border pb-8 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="font-serif text-4xl font-semibold text-ink sm:text-5xl">
            {title}
          </h1>
          {description && (
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-ink-muted">
            {products.length} {products.length === 1 ? 'item' : 'items'}
          </span>
          <label htmlFor="collection-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="collection-sort"
            value={sort}
            onChange={(e) => setSearchParams({sort: e.target.value})}
            className="ui-select cursor-pointer rounded-full border border-border-strong bg-surface py-2 pl-4 text-xs font-medium text-ink focus:border-accent focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-base text-ink-muted">
            No products in this collection yet.
          </p>
          <Link
            to="/collections/all"
            className="mt-6 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface"
          >
            View all products
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              loading={idx < 4 ? 'eager' : 'lazy'}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const PRODUCT_CARD_FRAGMENT = `#graphql
  fragment CollectionProductCard on Product {
    id
    title
    handle
    availableForSale
    totalInventory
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
` as const;

const ALL_PRODUCTS_COLLECTION_QUERY = `#graphql
  query AllProductsCollection(
    $country: CountryCode
    $language: LanguageCode
    $sortKey: ProductSortKeys
    $reverse: Boolean
  ) @inContext(country: $country, language: $language) {
    products(first: 48, sortKey: $sortKey, reverse: $reverse) {
      nodes {
        ...CollectionProductCard
      }
    }
  }
  ${PRODUCT_CARD_FRAGMENT}
` as const;

const COLLECTION_BY_HANDLE_QUERY = `#graphql
  query CollectionByHandle(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
    $sortKey: ProductCollectionSortKeys
    $reverse: Boolean
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      title
      handle
      description
      products(first: 48, sortKey: $sortKey, reverse: $reverse) {
        nodes {
          ...CollectionProductCard
        }
      }
    }
  }
  ${PRODUCT_CARD_FRAGMENT}
` as const;
