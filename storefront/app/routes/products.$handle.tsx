import {useMemo, useRef, useState} from 'react';
import {Analytics, CartForm, Image, Money} from '@shopify/hydrogen';
import {Link, useLoaderData, useSearchParams} from 'react-router';
import type {Route} from './+types/products.$handle';
import {BRAND_CONFIG, resolveSwatchHex} from '~/config/brand';
import {getReviewsForProduct, getShopRatingSummary} from '~/data/reviews';
import {useAside} from '~/components/Aside';
import {SizeGuideDialog} from '~/components/SizeGuideDialog';
import {ProductCard, type ProductCardData} from '~/components/ProductCard';
import {JsonLd} from '~/components/JsonLd';
import {
  buildBreadcrumbSchema,
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';

interface SiblingSwatch {
  color: string;
  handle: string;
  hexCode?: string | null;
  imageUrl?: string;
}

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

export const meta: Route.MetaFunction = ({data}) => {
  const product = data?.product;
  if (!product) return [{title: BRAND_CONFIG.name}];
  const firstVariant = product.variants?.nodes?.[0];
  return buildSeoMeta({
    title: `${product.seo?.title || product.title} — ${BRAND_CONFIG.name}`,
    description:
      product.seo?.description ||
      product.description ||
      BRAND_CONFIG.tagline,
    url: data.canonicalUrl,
    image: product.images?.nodes?.[0]?.url,
    type: 'product',
    priceAmount: firstVariant?.price?.amount,
    priceCurrency: firstVariant?.price?.currencyCode,
    availability: firstVariant?.availableForSale ? 'in stock' : 'out of stock',
  });
};

export async function loader({params, request, context}: Route.LoaderArgs) {
  const {handle} = params;
  if (!handle) {
    throw new Response('Missing product handle', {status: 400});
  }

  const {storefront} = context;
  const [{product}, relatedData] = await Promise.all([
    storefront.query(PRODUCT_DETAIL_QUERY, {
      variables: {handle},
      cache: storefront.CacheShort(),
    }),
    storefront.query(RELATED_PRODUCTS_QUERY, {
      cache: storefront.CacheShort(),
    }),
  ]);

  if (!product) {
    throw new Response('Product not found', {status: 404});
  }

  let siblingSwatches: SiblingSwatch[] = [];
  if (product.colorSiblings?.value) {
    try {
      siblingSwatches = JSON.parse(
        product.colorSiblings.value,
      ) as SiblingSwatch[];
    } catch {
      siblingSwatches = [];
    }
  }

  const related = (relatedData.products.nodes as ProductCardData[])
    .filter((p) => p.handle !== product.handle)
    .slice(0, 4);

  const origin = new URL(request.url).origin;
  const canonicalUrl = getCanonicalUrl(request.url, `/products/${product.handle}`);

  return {product, siblingSwatches, related, origin, canonicalUrl};
}

/**
 * Wrapper keys on `product.id` so navigating between sibling color products
 * or related products always cleanly resets selected options and gallery state.
 */
export default function ProductPage() {
  const data = useLoaderData<typeof loader>();
  return <ProductDetailContent key={data.product.id} {...data} />;
}

function ProductDetailContent({
  product,
  siblingSwatches,
  related,
  origin,
  canonicalUrl,
}: Awaited<ReturnType<typeof loader>>) {
  const {open} = useAside();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [colorPreference, setColorPreference] = useState('');

  const ratingSummary = getShopRatingSummary();
  const productReviews = getReviewsForProduct(product.handle);

  const variants = product.variants.nodes as Array<{
    id: string;
    title: string;
    availableForSale: boolean;
    quantityAvailable?: number | null;
    sku?: string | null;
    price: {amount: string; currencyCode: string};
    compareAtPrice?: {amount: string; currencyCode: string} | null;
    image?: {
      id?: string | null;
      url: string;
      altText?: string | null;
      width?: number | null;
      height?: number | null;
    } | null;
    selectedOptions: Array<{name: string; value: string}>;
  }>;

  const initialVariant = useMemo(() => {
    // Support ad deep-linking via URL params like ?Color=Sage&Size=Medium
    const urlMatched = variants.find(
      (v) =>
        v.selectedOptions.length > 0 &&
        v.selectedOptions.every((opt) => {
          const param = searchParams.get(opt.name);
          return param
            ? param.toLowerCase() === opt.value.toLowerCase()
            : true;
        }) &&
        v.selectedOptions.some((opt) => searchParams.has(opt.name)),
    );
    return urlMatched ?? variants.find((v) => v.availableForSale) ?? variants[0];
  }, [variants, searchParams]);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(
    () => {
      const map: Record<string, string> = {};
      for (const opt of initialVariant?.selectedOptions ?? []) {
        map[opt.name] = opt.value;
      }
      return map;
    },
  );

  const selectedVariant = useMemo(() => {
    return (
      variants.find((variant) =>
        variant.selectedOptions.every(
          (opt) => selectedOptions[opt.name] === opt.value,
        ),
      ) ?? initialVariant
    );
  }, [variants, selectedOptions, initialVariant]);

  const galleryImages = useMemo(() => {
    const raw = product.images.nodes as Array<{
      id?: string | null;
      url: string;
      altText?: string | null;
      width?: number | null;
      height?: number | null;
    }>;
    if (
      selectedVariant?.image &&
      !raw.some((img) => img.url === selectedVariant.image?.url)
    ) {
      return [selectedVariant.image, ...raw];
    }
    return raw;
  }, [product.images.nodes, selectedVariant]);

  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const touchStartXRef = useRef<number | null>(null);

  const displayedImage =
    galleryImages.find((img) => img.url === activeImageUrl) ??
    selectedVariant?.image ??
    galleryImages[0] ??
    null;

  const activeIndex = useMemo(() => {
    if (!displayedImage) return 0;
    const idx = galleryImages.findIndex(
      (img) => img.url === displayedImage.url,
    );
    return idx >= 0 ? idx : 0;
  }, [galleryImages, displayedImage]);

  const stepGallery = (delta: -1 | 1) => {
    if (galleryImages.length <= 1) return;
    const nextIdx =
      (activeIndex + delta + galleryImages.length) % galleryImages.length;
    const nextImg = galleryImages[nextIdx];
    if (nextImg) {
      setActiveImageUrl(nextImg.url);
      thumbRefs.current[nextIdx]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  };

  const handleGalleryKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepGallery(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepGallery(1);
    }
  };

  const handleSelectOption = (optionName: string, value: string) => {
    const next = {...selectedOptions, [optionName]: value};
    setSelectedOptions(next);

    // Sync selected variant to URL without scroll jump for shareable/ad links
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set(optionName, value);
    setSearchParams(nextParams, {replace: true, preventScrollReset: true});

    const matched = variants.find((v) =>
      v.selectedOptions.every((opt) => next[opt.name] === opt.value),
    );
    if (matched?.image?.url) {
      setActiveImageUrl(matched.image.url);
    }
  };

  const isVariantOptionAvailable = (optionName: string, value: string) => {
    const candidate = {...selectedOptions, [optionName]: value};
    return variants.some(
      (v) =>
        v.availableForSale &&
        v.selectedOptions.every((opt) => candidate[opt.name] === opt.value),
    );
  };

  const qtyAvailable = selectedVariant?.quantityAvailable;
  const isLowStock =
    selectedVariant?.availableForSale &&
    typeof qtyAvailable === 'number' &&
    qtyAvailable > 0 &&
    qtyAvailable <= 5;

  const compareAt = selectedVariant?.compareAtPrice;
  const isOnSale =
    compareAt &&
    selectedVariant &&
    Number.parseFloat(compareAt.amount) >
      Number.parseFloat(selectedVariant.price.amount);

  const nonDefaultOptions = (
    product.options as Array<{
      name: string;
      optionValues: Array<{name: string}>;
    }>
  ).filter(
    (opt) =>
      !(
        opt.name === 'Title' &&
        opt.optionValues.length === 1 &&
        opt.optionValues[0].name === 'Default Title'
      ),
  );

  const isKimono = /kimono|robe/i.test(product.productType || product.title);
  const isUndies = /undies|boybrief|thong|panties|underwear/i.test(
    `${product.productType || ''} ${product.title}`,
  );
  const hasPackOption = (
    product.options as Array<{name: string}>
  ).some((o) => /pack|quantity/i.test(o.name));

  const fabricLabel = isKimono
    ? 'Lightweight Travel Faux Silk'
    : '67% Bamboo · 28% Organic Cotton';
  const returnLabel = isUndies
    ? 'Final Sale (Intimates)'
    : isKimono
      ? 'Final Sale (Promo)'
      : '14-Day Returns & Exchanges';
  const careText = isKimono
    ? 'Lightweight, wrinkle-free faux silk that packs effortlessly for travel and bridal mornings. Wash cold with like colors before first wear and hang dry.'
    : 'Our signature 67% bamboo, 28% certified organic cotton, and 5% spandex jersey knit. Machine wash cold on gentle cycle and lay flat or hang dry.';
  const shippingPolicyText =
    isKimono || isUndies
      ? `In-stock pieces ship in 1–2 business days from our California studio with free U.S. shipping over $${BRAND_CONFIG.freeShippingThreshold}. ${isUndies ? 'For hygiene reasons, intimate items are non-refundable.' : 'Discounted kimono robes are final sale.'}`
      : `In-stock pieces ship in 1–2 business days from our California studio with free U.S. shipping over $${BRAND_CONFIG.freeShippingThreshold}. Returns and exchanges are accepted on unworn items — contact us within 7 days of delivery and ship back within 14 days.`;

  // Rich Product JSON-LD (Google Merchant / Shopping + AI Shopping Agents)
  const prices = variants.map((v) => Number.parseFloat(v.price.amount));
  const lowPrice = prices.length ? Math.min(...prices).toFixed(2) : undefined;
  const highPrice = prices.length ? Math.max(...prices).toFixed(2) : undefined;
  const currency = selectedVariant?.price.currencyCode ?? 'USD';

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: product.title,
    url: canonicalUrl,
    description: product.description || BRAND_CONFIG.tagline,
    image: galleryImages.map((img) => img.url),
    sku: selectedVariant?.sku || undefined,
    material: fabricLabel,
    brand: {'@type': 'Brand', name: product.vendor || BRAND_CONFIG.name},
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: ratingSummary.score,
      reviewCount: String(ratingSummary.count),
    },
    review: productReviews.slice(0, 3).map((r) => ({
      '@type': 'Review',
      author: {'@type': 'Person', name: r.author},
      reviewRating: {'@type': 'Rating', ratingValue: String(r.rating), bestRating: '5'},
      reviewBody: r.body,
    })),
    offers:
      variants.length > 1
        ? {
            '@type': 'AggregateOffer',
            url: canonicalUrl,
            priceCurrency: currency,
            lowPrice,
            highPrice,
            offerCount: variants.length,
            availability: variants.some((v) => v.availableForSale)
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'US',
              returnPolicyCategory:
                'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: 14,
            },
            shippingDetails: {
              '@type': 'OfferShippingDetails',
              shippingDestination: {
                '@type': 'DefinedRegion',
                addressCountry: 'US',
              },
              deliveryTime: {
                '@type': 'ShippingDeliveryTime',
                handlingTime: {
                  '@type': 'QuantitativeValue',
                  minValue: 1,
                  maxValue: 2,
                  unitCode: 'DAY',
                },
              },
            },
          }
        : selectedVariant
          ? {
              '@type': 'Offer',
              url: canonicalUrl,
              priceCurrency: currency,
              price: selectedVariant.price.amount,
              availability: selectedVariant.availableForSale
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              itemCondition: 'https://schema.org/NewCondition',
            }
          : undefined,
  };

  return (
    <div className="pb-24 sm:pb-0">
      <JsonLd data={productSchema} />
      <JsonLd
        data={buildBreadcrumbSchema(origin, [
          {name: 'Home', path: '/'},
          {name: 'Shop', path: '/collections/all'},
          {name: product.title, path: `/products/${product.handle}`},
        ])}
      />

      {selectedVariant && (
        <Analytics.ProductView
          data={{
            products: [
              {
                id: product.id,
                title: product.title,
                price: selectedVariant.price.amount,
                vendor: product.vendor || BRAND_CONFIG.name,
                variantId: selectedVariant.id,
                variantTitle: selectedVariant.title,
                quantity: 1,
              },
            ],
          }}
        />
      )}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
          <Link to="/" className="hover:text-ink">
            Home
          </Link>
          <span className="mx-2">/</span>
          <Link to="/collections/all" className="hover:text-ink">
            Shop
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink">{product.title}</span>
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left: High-Speed Editorial Gallery */}
          <div className="min-w-0 lg:col-span-7">
            <div
              className="group/gallery relative aspect-[4/5] w-full overflow-hidden rounded-3xl bg-surface ring-1 ring-border/75"
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartXRef.current;
                touchStartXRef.current = null;
                if (startX === null) return;
                const endX = e.changedTouches[0]?.clientX ?? startX;
                const deltaX = endX - startX;
                if (Math.abs(deltaX) >= 40) {
                  stepGallery(deltaX < 0 ? 1 : -1);
                }
              }}
            >
              {displayedImage ? (
                <Image
                  key={displayedImage.url}
                  data={displayedImage}
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  fetchPriority="high"
                  loading="eager"
                  decoding="sync"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                  No product photo
                </div>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepGallery(-1)}
                    onKeyDown={handleGalleryKeyDown}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-ink shadow-md ring-1 ring-ink/10 backdrop-blur-sm transition hover:scale-105 hover:bg-surface active:scale-95 sm:left-4"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepGallery(1)}
                    onKeyDown={handleGalleryKeyDown}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-ink shadow-md ring-1 ring-ink/10 backdrop-blur-sm transition hover:scale-105 hover:bg-surface active:scale-95 sm:right-4"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                  <span
                    aria-live="polite"
                    className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-ink/70 px-2.5 py-1 text-[11px] font-medium tracking-wide text-surface backdrop-blur-xs sm:bottom-4 sm:right-4"
                  >
                    {activeIndex + 1} / {galleryImages.length}
                  </span>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:gap-3 sm:overflow-visible sm:pb-0">
                {galleryImages.map((img, i) => {
                  const isActive = i === activeIndex;
                  return (
                    <button
                      key={img.id ?? img.url}
                      ref={(el) => {
                        thumbRefs.current[i] = el;
                      }}
                      type="button"
                      onClick={() => setActiveImageUrl(img.url)}
                      onKeyDown={handleGalleryKeyDown}
                      aria-label={`View photo ${i + 1}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`aspect-[4/5] w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 bg-linen transition sm:w-auto ${
                        isActive
                          ? 'border-accent'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <Image
                        data={img}
                        sizes="110px"
                        fetchPriority="low"
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Conversion Buy Box */}
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <span className="text-accent" aria-hidden="true">
                  ★★★★★
                </span>
                <a href="#product-reviews" className="hover:text-ink">
                  {ratingSummary.score} · {ratingSummary.countLabel}
                </a>
              </div>

              <h1 className="mt-2 font-serif text-4xl font-semibold leading-tight text-ink">
                {product.title}
              </h1>

              {/* Price & Sale Row */}
              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-2xl font-semibold text-ink">
                  {selectedVariant && (
                    <Money as="span" data={selectedVariant.price as any} />
                  )}
                </span>
                {isOnSale && compareAt && (
                  <span className="text-base text-ink-muted line-through">
                    <Money as="span" data={compareAt as any} />
                  </span>
                )}
                {isLowStock && (
                  <span className="ml-auto rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                    Only {qtyAvailable} left
                  </span>
                )}
              </div>

              {/* Bundle Savings Callout */}
              <div className="mt-5 rounded-2xl border border-border bg-linen/75 px-4 py-3 text-xs leading-relaxed text-ink">
                <strong className="font-semibold text-accent">
                  Bundle &amp; Save:
                </strong>{' '}
                Mix any 3+ pieces for 15% off, or 5+ pieces for 20% off + free
                U.S. shipping.{' '}
                <Link
                  to="/l/essentials-bundle"
                  className="font-semibold underline underline-offset-4 hover:text-accent"
                >
                  Build a bundle
                </Link>
              </div>

              {/* Sibling Color Product Swatches (when using etsy-to-shopify `sibling-link` mode) */}
              {siblingSwatches.length > 1 && (
                <div className="mt-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    Shade
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {siblingSwatches.map((sib) => {
                      const isCurrent = sib.handle === product.handle;
                      return (
                        <Link
                          key={sib.handle}
                          to={`/products/${sib.handle}`}
                          prefetch="intent"
                          title={sib.color}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            isCurrent
                              ? 'border-ink bg-ink text-surface'
                              : 'border-border-strong bg-surface text-ink hover:border-ink'
                          }`}
                        >
                          <span
                            className={`h-3.5 w-3.5 rounded-full border ${
                              isCurrent
                                ? 'border-surface/50 ring-1 ring-surface/25'
                                : 'border-ink/20'
                            }`}
                            style={{
                              backgroundColor: resolveSwatchHex(
                                sib.color,
                                sib.hexCode,
                              ),
                            }}
                          />
                          {sib.color}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Standard Shopify Options (Color swatches + Size pills) */}
              <div className="mt-6 space-y-6">
                {nonDefaultOptions.map((option) => {
                  const isColor = /colou?r|shade/i.test(option.name);
                  const isSize = /size/i.test(option.name);
                  const currentVal = selectedOptions[option.name];

                  return (
                    <div key={option.name}>
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                          {option.name}:{' '}
                          <span className="font-semibold text-ink">
                            {currentVal}
                          </span>
                        </p>
                        {isSize && (
                          <button
                            type="button"
                            onClick={() => setSizeGuideOpen(true)}
                            className="cursor-pointer text-xs font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                          >
                            Size Guide
                          </button>
                        )}
                      </div>

                      {isColor ? (
                        <div className="mt-3 flex flex-wrap gap-2.5">
                          {option.optionValues.map(({name}) => {
                            const selected = currentVal === name;
                            const available = isVariantOptionAvailable(
                              option.name,
                              name,
                            );
                            return (
                              <button
                                key={name}
                                type="button"
                                onClick={() =>
                                  handleSelectOption(option.name, name)
                                }
                                aria-pressed={selected}
                                title={name}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                                  selected
                                    ? 'border-ink bg-ink text-surface'
                                    : 'border-border-strong bg-surface text-ink hover:border-ink'
                                } ${!available ? 'opacity-45 line-through' : ''}`}
                              >
                                <span
                                  className={`h-3.5 w-3.5 rounded-full border ${
                                    selected
                                      ? 'border-surface/50 ring-1 ring-surface/25'
                                      : 'border-ink/20'
                                  }`}
                                  style={{
                                    backgroundColor: resolveSwatchHex(name),
                                  }}
                                />
                                {name}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {option.optionValues.map(({name}) => {
                            const selected = currentVal === name;
                            const available = isVariantOptionAvailable(
                              option.name,
                              name,
                            );
                            return (
                              <button
                                key={name}
                                type="button"
                                onClick={() =>
                                  handleSelectOption(option.name, name)
                                }
                                aria-pressed={selected}
                                className={`min-w-12 cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                                  selected
                                    ? 'border-ink bg-ink text-surface'
                                    : 'border-border-strong bg-surface text-ink hover:border-ink'
                                } ${!available ? 'opacity-40 line-through' : ''}`}
                              >
                                {name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Color Preference Note for Multi-Pack Undies */}
              {(isUndies || hasPackOption) && (
                <div className="mt-6">
                  <label
                    htmlFor="color-preference-note"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted"
                  >
                    Color Preference{' '}
                    <span className="font-normal normal-case tracking-normal">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="color-preference-note"
                    type="text"
                    value={colorPreference}
                    onChange={(e) => setColorPreference(e.target.value)}
                    placeholder="e.g., Blackberry, Earth Red, Black — or leave blank for a curated assortment"
                    className="mt-2 w-full rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              {/* Primary Add to Bag Form */}
              <div className="mt-8">
                <CartForm
                  route="/cart"
                  action={CartForm.ACTIONS.LinesAdd}
                  inputs={{
                    lines: selectedVariant
                      ? [
                          {
                            merchandiseId: selectedVariant.id,
                            quantity: 1,
                            ...(colorPreference.trim()
                              ? {
                                  attributes: [
                                    {
                                      key: 'Color Preference',
                                      value: colorPreference.trim(),
                                    },
                                  ],
                                }
                              : {}),
                          },
                        ]
                      : [],
                  }}
                >
                  {(fetcher) => {
                    const isAdding = fetcher.state !== 'idle';
                    const canAdd = Boolean(selectedVariant?.availableForSale);
                    return (
                      <button
                        type="submit"
                        disabled={!canAdd || isAdding}
                        onClick={() => {
                          if (canAdd) open('cart');
                        }}
                        className="flex w-full cursor-pointer items-center justify-center rounded-full bg-accent px-8 py-4 text-sm font-semibold text-surface shadow-sm transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-border-strong disabled:text-ink-muted"
                      >
                        {!canAdd
                          ? 'Sold Out'
                          : isAdding
                            ? 'Adding to Bag...'
                            : 'Add to Bag'}
                      </button>
                    );
                  }}
                </CartForm>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-ink-muted">
                  <span>
                    ✓ Free Shipping ${BRAND_CONFIG.freeShippingThreshold}+
                  </span>
                  <span>✓ Ships in 1–2 Days</span>
                  <span>✓ {returnLabel}</span>
                </div>
              </div>

              {/* Answer-Engine-Friendly Quick Specs */}
              <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface p-4 text-xs">
                <div>
                  <dt className="text-ink-muted">Fabric</dt>
                  <dd className="mt-0.5 font-medium text-ink">{fabricLabel}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Craft</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    Small-Batch Manila Studio
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Shipping</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    Free U.S. over ${BRAND_CONFIG.freeShippingThreshold}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Policy</dt>
                  <dd className="mt-0.5 font-medium text-ink">{returnLabel}</dd>
                </div>
              </dl>

              {/* Details & Care Accordion */}
              <div className="ui-accordion mt-8 border-t border-border">
                <details open>
                  <summary>Description &amp; Fit</summary>
                  <div
                    className="product-prose pb-5 pl-5 text-sm"
                    dangerouslySetInnerHTML={{
                      __html:
                        product.descriptionHtml ||
                        `<p>${BRAND_CONFIG.tagline}</p>`,
                    }}
                  />
                </details>
                <details>
                  <summary>Fabric &amp; Care</summary>
                  <div className="pb-5 pl-5 text-sm leading-relaxed text-ink-muted">
                    {careText}
                  </div>
                </details>
                <details>
                  <summary>Shipping &amp; Returns</summary>
                  <div className="pb-5 pl-5 text-sm leading-relaxed text-ink-muted">
                    {shippingPolicyText}
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>

        {/* Verified Reviews Section */}
        <section
          id="product-reviews"
          className="cv-auto mt-20 border-t border-border pt-14"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                Customer Reviews
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-ink">
                {ratingSummary.score} ★ · {ratingSummary.countLabel}
              </h2>
            </div>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {productReviews.slice(0, 3).map((rev) => (
              <blockquote
                key={rev.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
              >
                <div>
                  <p className="text-sm text-accent" aria-hidden="true">
                    {'★'.repeat(rev.rating)}
                  </p>
                  <p className="mt-2.5 text-sm font-semibold text-ink">
                    {rev.title}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    &ldquo;{rev.body}&rdquo;
                  </p>
                </div>
                <footer className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-ink-muted">
                  <span className="font-semibold text-ink">{rev.author}</span>
                  <span>{rev.dateLabel ?? rev.verifiedSource}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="cv-auto mt-20 border-t border-border pt-14">
            <h2 className="font-serif text-3xl font-semibold text-ink">
              Pair It With
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} loading="lazy" />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Add-to-Cart Bar */}
      {selectedVariant && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {product.title}
            </p>
            <p className="text-xs font-medium text-ink-muted">
              <Money as="span" data={selectedVariant.price as any} />
            </p>
          </div>
          <CartForm
            route="/cart"
            action={CartForm.ACTIONS.LinesAdd}
            inputs={{
              lines: [{merchandiseId: selectedVariant.id, quantity: 1}],
            }}
          >
            <button
              type="submit"
              disabled={!selectedVariant.availableForSale}
              onClick={() => {
                if (selectedVariant.availableForSale) open('cart');
              }}
              className="shrink-0 cursor-pointer rounded-full bg-accent px-6 py-2.5 text-xs font-semibold text-surface transition hover:bg-accent-hover disabled:bg-border-strong"
            >
              {selectedVariant.availableForSale ? 'Add to Bag' : 'Sold Out'}
            </button>
          </CartForm>
        </div>
      )}

      <SizeGuideDialog
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
      />
    </div>
  );
}

const PRODUCT_DETAIL_QUERY = `#graphql
  query ProductDetail(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      id
      title
      handle
      vendor
      productType
      description
      descriptionHtml
      seo {
        title
        description
      }
      colorSiblings: metafield(namespace: "custom", key: "color_siblings") {
        value
      }
      options {
        name
        optionValues {
          name
        }
      }
      images(first: 12) {
        nodes {
          id
          url
          altText
          width
          height
        }
      }
      variants(first: 100) {
        nodes {
          id
          title
          sku
          availableForSale
          quantityAvailable
          price {
            amount
            currencyCode
          }
          compareAtPrice {
            amount
            currencyCode
          }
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
` as const;

const RELATED_PRODUCTS_QUERY = `#graphql
  query RelatedProducts($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 6, sortKey: BEST_SELLING) {
      nodes {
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
    }
  }
` as const;
