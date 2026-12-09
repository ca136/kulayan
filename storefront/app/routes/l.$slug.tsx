import {Suspense, useState} from 'react';
import {CartForm, Image, Money, useOptimisticCart} from '@shopify/hydrogen';
import {
  Await,
  Link,
  useAsyncValue,
  useLoaderData,
  useRouteLoaderData,
} from 'react-router';
import type {CartApiQueryFragment} from 'storefrontapi.generated';
import type {Route} from './+types/l.$slug';
import type {RootLoader} from '~/root';
import {BRAND_CONFIG} from '~/config/brand';
import {type CampaignPackageTier, getCampaignBySlug} from '~/config/campaigns';
import {useAside} from '~/components/Aside';
import {JsonLd} from '~/components/JsonLd';
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

interface BundleProduct {
  id: string;
  handle: string;
  title: string;
  availableForSale: boolean;
  featuredImage?: {
    id?: string | null;
    url: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
  variants: {
    nodes: Array<{
      id: string;
      title: string;
      availableForSale: boolean;
      price: {amount: string; currencyCode: string};
    }>;
  };
}

export const meta: Route.MetaFunction = ({data}) => {
  if (!data?.campaign) return [{title: BRAND_CONFIG.name}];
  return buildSeoMeta({
    title: `${data.campaign.eyebrow} — ${BRAND_CONFIG.name}`,
    description: data.campaign.subheadline,
    url: data.canonicalUrl,
    image: data.products?.[0]?.featuredImage?.url,
  });
};

export async function loader({params, request, context}: Route.LoaderArgs) {
  const campaign = getCampaignBySlug(params.slug);
  if (!campaign) {
    throw new Response('Campaign not found', {status: 404});
  }

  const {storefront} = context;
  let products: BundleProduct[] = [];

  if (campaign.featuredCollectionHandle) {
    const colData = await storefront.query(CAMPAIGN_COLLECTION_PRODUCTS_QUERY, {
      variables: {handle: campaign.featuredCollectionHandle},
      cache: storefront.CacheShort(),
    });
    products = (colData.collection?.products?.nodes ?? []) as BundleProduct[];
  }

  if (products.length === 0) {
    const productsData = await storefront.query(CAMPAIGN_PRODUCTS_QUERY, {
      cache: storefront.CacheShort(),
    });
    products = productsData.products.nodes as BundleProduct[];
  }

  const origin = new URL(request.url).origin;

  return {
    campaign,
    products,
    origin,
    canonicalUrl: getCanonicalUrl(request.url, `/l/${campaign.slug}`),
  };
}

/**
 * Keys on `campaign.slug` so switching between `/l/bridal-party` and `/l/essentials-bundle`
 * always cleanly resets the selected package tier.
 */
export default function CampaignLandingPage() {
  const data = useLoaderData<typeof loader>();
  return <CampaignContent key={data.campaign.slug} {...data} />;
}

function CampaignContent({
  campaign,
  products,
  origin,
  canonicalUrl,
}: Awaited<ReturnType<typeof loader>>) {
  const rootData = useRouteLoaderData<RootLoader>('root');
  const recommendedPkg =
    campaign.packages.find((p) => p.recommended) ?? campaign.packages[0];
  const [selectedPkgId, setSelectedPkgId] = useState(recommendedPkg.id);
  const selectedPkg =
    campaign.packages.find((p) => p.id === selectedPkgId) ?? recommendedPkg;

  const heroImage =
    products.find((p) => p.featuredImage)?.featuredImage ?? null;

  const offerCatalogSchema = {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    name: campaign.eyebrow,
    description: campaign.subheadline,
    url: canonicalUrl,
    itemListElement: campaign.packages.map((pkg) => ({
      '@type': 'Offer',
      name: `${pkg.name} (${pkg.subtitle})`,
      description: `${pkg.savingsLabel}. ${pkg.highlights.join('. ')}`,
    })),
  };

  return (
    <div className="pb-24">
      <JsonLd data={offerCatalogSchema} />
      <JsonLd data={buildFaqSchema(campaign.faqs)} />
      <JsonLd
        data={buildBreadcrumbSchema(origin, [
          {name: 'Home', path: '/'},
          {name: campaign.eyebrow, path: `/l/${campaign.slug}`},
        ])}
      />
      {/* Focused High-Conversion Landing Hero */}
      <section className="border-b border-border bg-linen/70">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="min-w-0 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-accent shadow-xs">
              {campaign.eyebrow}
            </span>

            <h1 className="mt-5 font-serif text-[2.25rem] font-semibold leading-[1.08] text-ink sm:text-5xl lg:text-[3.4rem]">
              {campaign.headline}
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted">
              {campaign.subheadline}
            </p>

            {/* Color Palette Preview */}
            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                {campaign.colorPaletteTitle}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                {campaign.colorPalette.map((swatch) => (
                  <div
                    key={swatch.name}
                    className="inline-flex items-center gap-2 text-xs font-medium text-ink"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-ink/20 shadow-xs"
                      style={{backgroundColor: swatch.hex}}
                    />
                    {swatch.name}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#package-builder"
                className="inline-flex items-center justify-center rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-surface shadow-sm transition hover:bg-accent-hover"
              >
                {campaign.ctaLabel}
              </a>
              {campaign.secondaryCtaLabel && campaign.secondaryCtaTo && (
                <Link
                  to={campaign.secondaryCtaTo}
                  className="inline-flex items-center justify-center rounded-full border border-ink/25 bg-surface px-6 py-3.5 text-sm font-semibold text-ink transition hover:border-ink"
                >
                  {campaign.secondaryCtaLabel}
                </Link>
              )}
            </div>

            <p className="mt-4 text-xs font-medium text-sage">
              ✓ {campaign.heroBadge}
            </p>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <div className="aspect-[4/5] w-full overflow-hidden rounded-3xl bg-surface shadow-lg shadow-ink/6 ring-1 ring-border/80">
              {heroImage ? (
                <Image
                  data={heroImage}
                  sizes="(min-width: 1024px) 40vw, 95vw"
                  fetchPriority="high"
                  loading="eager"
                  decoding="sync"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                  Campaign imagery
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Step 1: Choose Package Tier */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            Step 1 of 2
          </p>
          <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink sm:text-4xl">
            Choose Your Package Tier
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Pick a bundle size below, then mix and match any styles, colors, and
            sizes.
          </p>
        </div>

        <div
          className={`mt-8 grid gap-5 ${
            campaign.packages.length === 2
              ? 'mx-auto max-w-4xl md:grid-cols-2'
              : 'md:grid-cols-3'
          }`}
        >
          {campaign.packages.map((pkg) => {
            const isSelected = pkg.id === selectedPkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedPkgId(pkg.id)}
                aria-pressed={isSelected}
                className={`relative flex cursor-pointer flex-col rounded-3xl border-2 p-6 text-left transition ${
                  isSelected
                    ? 'border-accent bg-surface shadow-lg shadow-accent/10'
                    : 'border-border bg-surface/80 hover:border-border-strong'
                }`}
              >
                {pkg.badge && (
                  <span className="absolute -top-3 right-5 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-surface">
                    {pkg.badge}
                  </span>
                )}
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-2xl font-semibold text-ink">
                    {pkg.name}
                  </h3>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-sage-soft px-2.5 py-1 text-xs font-semibold text-sage">
                    {pkg.savingsLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-ink-muted">
                  {pkg.subtitle}
                </p>
                <ul className="mt-5 space-y-2 text-xs leading-relaxed text-ink-muted">
                  {pkg.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <span className="text-sage">✓</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Interactive Quick-Add Bundle Builder */}
      <section
        id="package-builder"
        className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              Step 2 of 2 · {selectedPkg.name} ({selectedPkg.savingsLabel})
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-ink sm:text-4xl">
              Add {selectedPkg.itemCount}+ Pieces to Your Bag
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Pick any size or color below — we&apos;ll track your bundle savings
            as you add.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <QuickBundleCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Why It Converts / Benefits */}
      <section className="cv-auto mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 rounded-3xl border border-border bg-surface p-8 sm:p-10 md:grid-cols-3">
          {campaign.benefits.map((b) => (
            <div key={b.title}>
              <h3 className="font-serif text-2xl font-semibold text-ink">
                {b.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {b.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Testimonial */}
      <section className="mx-auto max-w-3xl px-4 pt-16 text-center sm:px-6">
        <p className="text-base text-accent" aria-hidden="true">
          ★★★★★
        </p>
        <blockquote className="mt-4 font-serif text-2xl font-medium italic leading-relaxed text-ink sm:text-3xl">
          &ldquo;{campaign.testimonial.quote}&rdquo;
        </blockquote>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
          {campaign.testimonial.author} · {campaign.testimonial.detail}
        </p>
      </section>

      {/* Campaign FAQ */}
      <section
        aria-labelledby="campaign-faq"
        className="cv-auto mx-auto max-w-3xl px-4 pt-16 sm:px-6"
      >
        <h2
          id="campaign-faq"
          className="text-center font-serif text-3xl font-semibold text-ink"
        >
          Frequently Asked Questions
        </h2>
        <div className="ui-accordion mt-6 border-t border-border">
          {campaign.faqs.map((faq) => (
            <details key={faq.question}>
              <summary>{faq.question}</summary>
              <div className="pb-5 pl-5 text-sm leading-relaxed text-ink-muted">
                {faq.answer}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Live Sticky Bundle Progress Bar */}
      {rootData?.cart && (
        <Suspense fallback={null}>
          <Await resolve={rootData.cart}>
            <StickyBundleBar selectedPkg={selectedPkg} />
          </Await>
        </Suspense>
      )}
    </div>
  );
}

function StickyBundleBar({selectedPkg}: {selectedPkg: CampaignPackageTier}) {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cart = useOptimisticCart(originalCart);
  const {open} = useAside();

  const qty = cart?.totalQuantity ?? 0;
  const remaining = Math.max(0, selectedPkg.itemCount - qty);
  const progress = Math.min(100, (qty / selectedPkg.itemCount) * 100);

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink">
            {remaining > 0 ? (
              <span className="truncate">
                <strong>
                  {qty}/{selectedPkg.itemCount}
                </strong>{' '}
                pieces in <strong>{selectedPkg.name}</strong> — add{' '}
                <strong className="text-accent">{remaining} more</strong> (
                {selectedPkg.savingsLabel})
              </span>
            ) : (
              <span className="truncate font-semibold text-sage">
                ✓ {selectedPkg.name} unlocked ({qty} pieces ·{' '}
                {selectedPkg.savingsLabel})
              </span>
            )}
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{width: `${progress}%`}}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => open('cart')}
          className="shrink-0 cursor-pointer rounded-full bg-ink px-5 py-2.5 text-xs font-semibold text-surface transition hover:bg-accent"
        >
          View Bag ({qty})
        </button>
      </div>
    </div>
  );
}

function QuickBundleCard({product}: {product: BundleProduct}) {
  const {open} = useAside();
  const variants = product.variants.nodes;
  const firstAvailable =
    variants.find((v) => v.availableForSale) ?? variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState(
    firstAvailable?.id ?? '',
  );
  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) ?? firstAvailable;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
      <Link
        to={`/products/${product.handle}`}
        className="aspect-[4/5] w-full overflow-hidden bg-linen"
      >
        {product.featuredImage ? (
          <Image
            data={product.featuredImage}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            loading="lazy"
            className="h-full w-full object-cover object-top transition duration-500 hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-ink-muted">
            No image
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <Link
            to={`/products/${product.handle}`}
            className="line-clamp-2 text-sm font-semibold text-ink hover:text-accent"
          >
            {product.title}
          </Link>
          {selectedVariant && (
            <p className="mt-1 text-sm font-medium text-ink-muted">
              <Money as="span" data={selectedVariant.price as any} />
            </p>
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          {variants.length > 1 && (
            <div>
              <label htmlFor={`variant-${product.id}`} className="sr-only">
                Select option for {product.title}
              </label>
              <select
                id={`variant-${product.id}`}
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="ui-select w-full cursor-pointer rounded-xl border border-border-strong bg-canvas px-3 py-2 text-xs font-medium text-ink focus:border-accent focus:outline-none"
              >
                {variants.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    disabled={!v.availableForSale}
                  >
                    {v.title}
                    {!v.availableForSale ? ' (Sold Out)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <CartForm
            route="/cart"
            action={CartForm.ACTIONS.LinesAdd}
            inputs={{
              lines: selectedVariant
                ? [{merchandiseId: selectedVariant.id, quantity: 1}]
                : [],
            }}
          >
            <button
              type="submit"
              disabled={!selectedVariant?.availableForSale}
              onClick={() => {
                if (selectedVariant?.availableForSale) open('cart');
              }}
              className="w-full cursor-pointer rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-surface transition hover:bg-accent disabled:cursor-not-allowed disabled:bg-border-strong disabled:text-ink-muted"
            >
              {selectedVariant?.availableForSale
                ? '+ Add to Package'
                : 'Sold Out'}
            </button>
          </CartForm>
        </div>
      </div>
    </article>
  );
}

const CAMPAIGN_COLLECTION_PRODUCTS_QUERY = `#graphql
  query CampaignCollectionProducts(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      products(first: 12, sortKey: BEST_SELLING) {
        nodes {
          id
          handle
          title
          availableForSale
          featuredImage {
            id
            url
            altText
            width
            height
          }
          variants(first: 20) {
            nodes {
              id
              title
              availableForSale
              price {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  }
` as const;

const CAMPAIGN_PRODUCTS_QUERY = `#graphql
  query CampaignProducts($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 8, sortKey: BEST_SELLING) {
      nodes {
        id
        handle
        title
        availableForSale
        featuredImage {
          id
          url
          altText
          width
          height
        }
        variants(first: 20) {
          nodes {
            id
            title
            availableForSale
            price {
              amount
              currencyCode
            }
          }
        }
      }
    }
  }
` as const;
