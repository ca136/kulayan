import {useMemo, useState} from 'react';
import {CartForm, Image, Money} from '@shopify/hydrogen';
import {Link} from 'react-router';
import {resolveSwatchHex} from '~/config/brand';
import {useAside} from '~/components/Aside';

export interface ProductCardImage {
  id?: string | null;
  url: string;
  altText?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface ProductCardData {
  id: string;
  handle: string;
  title: string;
  availableForSale?: boolean;
  totalInventory?: number | null;
  priceRange: {
    minVariantPrice: {
      amount: string;
      currencyCode: string;
    };
  };
  compareAtPriceRange?: {
    minVariantPrice?: {
      amount: string;
      currencyCode: string;
    } | null;
  } | null;
  featuredImage?: ProductCardImage | null;
  images?: {
    nodes: ProductCardImage[];
  };
  options?: Array<{
    name: string;
    optionValues?: Array<{name: string}>;
  }>;
  variants?: {
    nodes: Array<{
      id: string;
      title: string;
      availableForSale: boolean;
      image?: ProductCardImage | null;
      selectedOptions?: Array<{
        name: string;
        value: string;
      }>;
    }>;
  };
}

interface ResolvedSwatch {
  key: string;
  label: string;
  rawValue: string;
  hex: string;
  image: ProductCardImage | null;
}

const SIZE_SUFFIX_RE =
  /\s*-\s*(xs\/s|s\/m|m\/l|l\/xl|xl\/2xl|2x\/3xl|3x\/4xl|xs|s|m|l|xl|2xl|short|petite).*$/i;
const PURE_SIZE_RE =
  /^(xs\/s|s\/m|m\/l|l\/xl|xl\/2xl|2x\/3xl|3x\/4xl|xs|s|m|l|xl|2xl|short|petite)(\s*-\s*(short|petite|regular|long))?$/i;

function normalizeColorLabel(raw: string): string {
  return raw.trim().replace(SIZE_SUFFIX_RE, '').trim();
}

export function ProductCard({
  product,
  loading = 'lazy',
}: {
  product: ProductCardData;
  loading?: 'eager' | 'lazy';
}) {
  const {open} = useAside();
  const [selectedSwatchKey, setSelectedSwatchKey] = useState<string | null>(
    null,
  );

  const primaryImage = product.featuredImage ?? product.images?.nodes?.[0];
  const secondaryImage = product.images?.nodes?.[1];
  const minPrice = product.priceRange.minVariantPrice;
  const compareAt = product.compareAtPriceRange?.minVariantPrice;
  const isOnSale =
    compareAt &&
    Number.parseFloat(compareAt.amount) > Number.parseFloat(minPrice.amount);

  const colorOption = product.options?.find((opt) =>
    /colou?r/i.test(opt.name),
  );

  const swatches = useMemo<ResolvedSwatch[]>(() => {
    if (!colorOption?.optionValues?.length) return [];

    const variants = product.variants?.nodes ?? [];
    const seen = new Map<string, ResolvedSwatch>();

    for (const optVal of colorOption.optionValues) {
      const rawValue = optVal.name;
      if (PURE_SIZE_RE.test(rawValue.trim())) continue;

      const label = normalizeColorLabel(rawValue);
      if (!label || PURE_SIZE_RE.test(label)) continue;

      const key = label.toLowerCase();
      const matchingVariant = variants.find((v) =>
        v.selectedOptions?.some(
          (o) =>
            o.name === colorOption.name &&
            normalizeColorLabel(o.value).toLowerCase() === key &&
            v.image,
        ),
      );
      const image = matchingVariant?.image ?? null;

      if (!seen.has(key)) {
        seen.set(key, {
          key,
          label,
          rawValue,
          hex: resolveSwatchHex(label),
          image,
        });
      } else if (!seen.get(key)!.image && image) {
        seen.get(key)!.image = image;
      }
    }

    return Array.from(seen.values());
  }, [colorOption, product.variants?.nodes]);

  const activeSwatch = useMemo(() => {
    if (!selectedSwatchKey) return null;
    return swatches.find((s) => s.key === selectedSwatchKey) ?? null;
  }, [selectedSwatchKey, swatches]);

  const displayedImage = activeSwatch?.image ?? primaryImage;
  const showHoverSecondary =
    !activeSwatch &&
    Boolean(secondaryImage) &&
    secondaryImage?.url !== displayedImage?.url;

  const productHref = useMemo(() => {
    if (activeSwatch && colorOption) {
      const params = new URLSearchParams();
      params.set(colorOption.name, activeSwatch.rawValue);
      return `/products/${product.handle}?${params.toString()}`;
    }
    return `/products/${product.handle}`;
  }, [activeSwatch, colorOption, product.handle]);

  const availableVariants = (product.variants?.nodes ?? []).filter(
    (v) => v.availableForSale,
  );
  const quickAddVariant =
    availableVariants.length === 1 ? availableVariants[0] : null;

  const isLowStock =
    product.availableForSale !== false &&
    typeof product.totalInventory === 'number' &&
    product.totalInventory > 0 &&
    product.totalInventory <= 5;

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-surface ring-1 ring-border/75">
        <Link
          to={productHref}
          prefetch="intent"
          className="block h-full w-full"
        >
          {displayedImage ? (
            <>
              <Image
                key={displayedImage.url}
                data={displayedImage}
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                aspectRatio="4/5"
                loading={loading}
                decoding="async"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
              {showHoverSecondary && secondaryImage && (
                <Image
                  data={secondaryImage}
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  aspectRatio="4/5"
                  loading="lazy"
                  fetchPriority="low"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover opacity-0 transition duration-500 sm:block sm:group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
              No image
            </div>
          )}
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {product.availableForSale === false && (
            <span className="rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-medium text-surface">
              Sold Out
            </span>
          )}
          {isOnSale && product.availableForSale !== false && (
            <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-surface">
              Sale
            </span>
          )}
          {isLowStock && (
            <span className="rounded-full bg-surface/92 px-2.5 py-1 text-[11px] font-semibold text-accent backdrop-blur-xs">
              Only {product.totalInventory} left
            </span>
          )}
        </div>

        {/* Desktop Quick-Add Overlay */}
        {product.availableForSale !== false && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 hidden opacity-0 transition duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 sm:block">
            {quickAddVariant ? (
              <CartForm
                route="/cart"
                action={CartForm.ACTIONS.LinesAdd}
                inputs={{
                  lines: [{merchandiseId: quickAddVariant.id, quantity: 1}],
                }}
              >
                <button
                  type="submit"
                  onClick={() => open('cart')}
                  className="w-full cursor-pointer rounded-full bg-surface/95 px-4 py-2 text-xs font-semibold text-ink shadow-md backdrop-blur-sm transition hover:bg-ink hover:text-surface"
                >
                  + Quick Add
                </button>
              </CartForm>
            ) : (
              <Link
                to={productHref}
                prefetch="intent"
                className="block w-full rounded-full bg-surface/95 px-4 py-2 text-center text-xs font-semibold text-ink shadow-md backdrop-blur-sm transition hover:bg-ink hover:text-surface"
              >
                Select Options
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-1.5">
        <div>
          <Link
            to={productHref}
            prefetch="intent"
            className="line-clamp-2 text-sm font-medium leading-snug text-ink transition group-hover:text-accent"
          >
            {product.title}
          </Link>

          {swatches.length > 0 && (
            <div
              className="-mx-1.5 mt-1.5 flex flex-wrap items-center gap-0.5"
              role="group"
              aria-label="Available colors"
            >
              {swatches.slice(0, 8).map((swatch) => {
                const isSelected = activeSwatch?.key === swatch.key;
                return (
                  <button
                    key={swatch.key}
                    type="button"
                    title={swatch.label}
                    aria-label={`View ${swatch.label}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedSwatchKey((prev) =>
                        prev === swatch.key ? null : swatch.key,
                      )
                    }
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition hover:scale-110"
                  >
                    <span
                      className={`h-4 w-4 rounded-full border border-ink/25 ${
                        isSelected ? 'ring-2 ring-ink ring-offset-1' : ''
                      }`}
                      style={{backgroundColor: swatch.hex}}
                    />
                  </button>
                );
              })}
              {swatches.length > 8 && (
                <Link
                  to={`/products/${product.handle}`}
                  className="px-1.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  +{swatches.length - 8}
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="mt-1 flex items-baseline gap-2 text-sm">
          <span className="font-semibold text-ink">
            <Money as="span" data={minPrice as any} />
          </span>
          {isOnSale && compareAt && (
            <span className="text-xs text-ink-muted line-through">
              <Money as="span" data={compareAt as any} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
