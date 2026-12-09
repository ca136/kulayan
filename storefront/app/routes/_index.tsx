import {Image} from '@shopify/hydrogen';
import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/_index';
import {BRAND_CONFIG} from '~/config/brand';
import {getFeaturedShopReviews, getShopRatingSummary} from '~/data/reviews';
import {ProductCard, type ProductCardData} from '~/components/ProductCard';
import {JsonLd} from '~/components/JsonLd';
import {
  buildFaqSchema,
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

export const meta: Route.MetaFunction = ({data}) => {
  return buildSeoMeta({
    title: `${BRAND_CONFIG.name} — Organic Bamboo & Cotton Essentials`,
    description: `${BRAND_CONFIG.tagline} ${BRAND_CONFIG.locationNote}. Free U.S. shipping over $${BRAND_CONFIG.freeShippingThreshold}.`,
    url: data?.canonicalUrl ?? `${BRAND_CONFIG.siteUrl}/`,
  });
};

export async function loader({request, context}: Route.LoaderArgs) {
  const {storefront} = context;

  const [collectionsData, productsData] = await Promise.all([
    storefront.query(HOME_COLLECTIONS_QUERY, {
      cache: storefront.CacheShort(),
    }),
    storefront.query(HOME_PRODUCTS_QUERY, {
      cache: storefront.CacheShort(),
    }),
  ]);

  const collections = collectionsData.collections.nodes
    .filter((c: any) => c.handle !== 'frontpage')
    .slice(0, 4);
  const curatedProducts = (productsData.frontpage?.products?.nodes ??
    []) as ProductCardData[];
  const products =
    curatedProducts.length > 0
      ? curatedProducts
      : (productsData.products.nodes as ProductCardData[]);
  const heroImageUrl =
    products.find((p) => p.featuredImage)?.featuredImage?.url ??
    collections.find((c: any) => c.image)?.image?.url ??
    null;

  return {
    collections,
    products,
    heroImageUrl,
    canonicalUrl: getCanonicalUrl(request.url, '/'),
  };
}

export default function HomePage() {
  const {collections, products} = useLoaderData<typeof loader>();
  const ratingSummary = getShopRatingSummary();
  const featuredReviews = getFeaturedShopReviews();
  const heroImage =
    products.find((p) => p.featuredImage)?.featuredImage ??
    collections.find((c: any) => c.image)?.image ??
    null;

  return (
    <div>
      <JsonLd data={buildFaqSchema(BRAND_CONFIG.faqs)} />
      {/* Editorial Split Hero */}
      <section className="relative overflow-hidden border-b border-border bg-linen/60">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="min-w-0 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink shadow-xs">
              <span className="text-accent" aria-hidden="true">
                ★★★★★
              </span>
              <span>
                {ratingSummary.score} · {ratingSummary.countLabel}
              </span>
            </div>

            <h1 className="mt-6 font-serif text-[2.5rem] font-semibold leading-[1.08] text-ink sm:text-5xl lg:text-[3.5rem]">
              Soft, vibrant essentials made to live &amp; travel in.
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-muted sm:text-lg">
              Breathable organic bamboo basics and machine-washable silky kimono
              robes, designed in California and ethically sewn in small batches
              for everyday comfort, effortless travel, and wedding mornings.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/collections/all"
                prefetch="intent"
                className="inline-flex items-center justify-center rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-surface shadow-sm transition hover:bg-accent-hover"
              >
                Shop All Essentials
              </Link>
              <Link
                to="/l/bridal-party"
                prefetch="intent"
                className="inline-flex items-center justify-center rounded-full border border-ink/25 bg-surface px-7 py-3.5 text-sm font-semibold text-ink transition hover:border-ink"
              >
                Bridal Party Sets
              </Link>
            </div>

            <p className="mt-6 text-xs tracking-wide text-ink-muted">
              {BRAND_CONFIG.locationNote}
            </p>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-3xl bg-surface shadow-xl shadow-ink/6 ring-1 ring-border/80 sm:aspect-[5/4] lg:aspect-[4/5]">
              {heroImage ? (
                <Image
                  data={heroImage}
                  sizes="(min-width: 1024px) 46vw, 95vw"
                  fetchPriority="high"
                  loading="eager"
                  decoding="sync"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-linen text-sm text-ink-muted">
                  Featured collection photography
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-2xl border border-border/80 bg-surface/95 px-5 py-4 shadow-lg shadow-ink/10 backdrop-blur-md sm:inset-x-6 sm:bottom-6">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-accent">
                  7,400+ Orders · Small-Batch Studio
                </p>
                <p className="mt-1 text-sm font-medium text-ink">
                  Mix any 3+ pieces and save 15% — or 5+ pieces for 20% off.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value / Trust Pillars Strip */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-border/70 lg:px-8">
          {BRAND_CONFIG.trustPillars.map((pillar, idx) => (
            <div
              key={pillar.title}
              className={`flex flex-col gap-1 ${idx > 0 ? 'lg:pl-6' : ''} ${idx < BRAND_CONFIG.trustPillars.length - 1 ? 'lg:pr-6' : ''}`}
            >
              <p className="text-sm font-semibold text-ink">{pillar.title}</p>
              <p className="text-xs leading-relaxed text-ink-muted">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Best-Sellers Grid */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8 lg:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              Most Loved
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink sm:text-4xl">
              Shop Our Bestsellers
            </h2>
          </div>
          <Link
            to="/collections/all"
            prefetch="intent"
            className="text-sm font-semibold text-ink underline decoration-border-strong underline-offset-4 transition hover:text-accent hover:decoration-accent"
          >
            View all products →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              loading={idx < 4 ? 'eager' : 'lazy'}
            />
          ))}
        </div>
      </section>

      {/* Dual Campaign / Package Feature Cards (Bridal + Bundle) */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-3xl border border-border bg-linen p-8 sm:p-10">
            <div>
              <span className="inline-block rounded-full bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                Bridal Morning Packages
              </span>
              <h2 className="mt-4 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                Bridal getting-ready sets they&apos;ll actually wear again.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                Coordinate silky floral, paisley, and jewel-toned kimono robes
                in French blue, teal, ruby red, purple, and more — ships in 1–2
                business days with group savings up to 25%.
              </p>
            </div>
            <div className="mt-8">
              <Link
                to="/l/bridal-party"
                prefetch="intent"
                className="inline-flex items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold text-surface transition hover:bg-accent"
              >
                Explore Bridal Packages →
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-border bg-sage-soft p-8 sm:p-10">
            <div>
              <span className="inline-block rounded-full bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-sage">
                Mix &amp; Match Bundles
              </span>
              <h2 className="mt-4 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                Build your top drawer &amp; save up to 20%.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                Combine organic bamboo boybriefs, wrap tops, and everyday basics
                across any color or size. Add 3+ pieces for 15% off or 5+ pieces
                for 20% off + free U.S. shipping.
              </p>
            </div>
            <div className="mt-8">
              <Link
                to="/l/essentials-bundle"
                prefetch="intent"
                className="inline-flex items-center justify-center rounded-full bg-sage px-6 py-3 text-sm font-semibold text-surface transition hover:bg-ink"
              >
                Build Your Bundle →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Collection */}
      {collections.length > 0 && (
        <section className="cv-auto mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                By Category
              </p>
              <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink sm:text-4xl">
                Shop by Collection
              </h2>
            </div>
            <Link
              to="/collections"
              prefetch="intent"
              className="text-sm font-semibold text-ink underline decoration-border-strong underline-offset-4 transition hover:text-accent"
            >
              All collections →
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {collections.map((collection: any) => {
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
                  {coverImage && (
                    <Image
                      data={coverImage}
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <h3 className="font-serif text-2xl font-semibold text-surface">
                      {collection.title}
                    </h3>
                    <span className="mt-1 inline-block text-xs font-medium text-canvas/90">
                      Explore →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Social Proof / Verified Reviews */}
      <section className="cv-auto mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Loved by Thousands
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink sm:text-4xl">
            {ratingSummary.score} ★ across {ratingSummary.countLabel}
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {featuredReviews.map((review) => (
            <blockquote
              key={review.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 transition hover:shadow-md hover:shadow-ink/5"
            >
              <div>
                <p className="text-sm text-accent" aria-label={`${review.rating} out of 5 stars`}>
                  {'★'.repeat(review.rating)}
                </p>
                <p className="mt-3 text-base font-semibold text-ink">
                  {review.title}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  &ldquo;{review.body}&rdquo;
                </p>
              </div>
              <footer className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
                <span className="font-semibold text-ink">{review.author}</span>
                <span className="truncate text-ink-muted">
                  {review.productLabel && review.productLabel !== review.title
                    ? review.productLabel
                    : (review.dateLabel ?? 'Verified Purchase')}
                </span>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* FAQ Accordion (Native <details> / <summary>) */}
      <section
        aria-labelledby="home-faq-heading"
        className="mx-auto max-w-3xl px-4 pt-20 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Questions
          </p>
          <h2
            id="home-faq-heading"
            className="mt-1.5 font-serif text-3xl font-semibold text-ink sm:text-4xl"
          >
            Good to Know
          </h2>
        </div>

        <div className="ui-accordion mt-8 border-t border-border">
          {BRAND_CONFIG.faqs.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <div className="pb-5 pl-5 text-sm leading-relaxed text-ink-muted">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

const HOME_COLLECTIONS_QUERY = `#graphql
  query HomeCollections($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collections(first: 6, sortKey: UPDATED_AT, reverse: true) {
      nodes {
        id
        title
        handle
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

const HOME_PRODUCT_CARD_FRAGMENT = `#graphql
  fragment HomeProductCard on Product {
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

const HOME_PRODUCTS_QUERY = `#graphql
  query HomeProducts($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    frontpage: collection(handle: "frontpage") {
      products(first: 8, sortKey: MANUAL) {
        nodes {
          ...HomeProductCard
        }
      }
    }
    products(first: 8, sortKey: BEST_SELLING) {
      nodes {
        ...HomeProductCard
      }
    }
  }
  ${HOME_PRODUCT_CARD_FRAGMENT}
` as const;
