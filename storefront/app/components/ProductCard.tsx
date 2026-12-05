import {CartForm, Image, Money} from '@shopify/hydrogen';
import {Link} from 'react-router';
import {resolveSwatchHex} from '~/config/brand';
import {useAside} from '~/components/Aside';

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
  featuredImage?: {
    id?: string | null;
    url: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
  images?: {
    nodes: Array<{
      id?: string | null;
      url: string;
      altText?: string | null;
      width?: number | null;
      height?: number | null;
    }>;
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
    }>;
  };
}

export function ProductCard({
  product,
  loading = 'lazy',
}: {
  product: ProductCardData;
  loading?: 'eager' | 'lazy';
}) {
  const {open} = useAside();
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
  const colorValues = colorOption?.optionValues?.map((v) => v.name) ?? [];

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
          to={`/products/${product.handle}`}
          prefetch="intent"
          className="block h-full w-full"
        >
          {primaryImage ? (
            <>
              <Image
                data={primaryImage}
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                aspectRatio="4/5"
                loading={loading}
                decoding="async"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
              {secondaryImage && (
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
                to={`/products/${product.handle}`}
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
            to={`/products/${product.handle}`}
            prefetch="intent"
            className="line-clamp-2 text-sm font-medium leading-snug text-ink transition group-hover:text-accent"
          >
            {product.title}
          </Link>

          {colorValues.length > 0 && (
            <div
              className="mt-2 flex items-center gap-1.5"
              aria-label="Available colors"
            >
              {colorValues.slice(0, 6).map((color) => (
                <span
                  key={color}
                  title={color}
                  className="h-3.5 w-3.5 rounded-full border border-ink/20"
                  style={{backgroundColor: resolveSwatchHex(color)}}
                />
              ))}
              {colorValues.length > 6 && (
                <span className="text-[11px] text-ink-muted">
                  +{colorValues.length - 6}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-1 flex items-baseline gap-2 text-sm">
          <span className="font-semibold text-ink">
            <Money data={minPrice as any} />
          </span>
          {isOnSale && compareAt && (
            <span className="text-xs text-ink-muted line-through">
              <Money data={compareAt as any} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
