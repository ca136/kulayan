import {useRef} from 'react';
import {CartForm, Image, Money, useOptimisticCart} from '@shopify/hydrogen';
import type {CartApiQueryFragment} from 'storefrontapi.generated';
import {Link} from 'react-router';
import {useAside} from '~/components/Aside';
import {BRAND_CONFIG} from '~/config/brand';

export function CartDrawerContent({
  cart: originalCart,
}: {
  cart: CartApiQueryFragment | null;
}) {
  const cart = useOptimisticCart(originalCart);
  const {close} = useAside();
  const discountInputRef = useRef<HTMLInputElement>(null);

  const lines = cart?.lines?.nodes ?? [];
  const totalQty = cart?.totalQuantity ?? 0;
  const subtotal = Number.parseFloat(cart?.cost?.subtotalAmount?.amount ?? '0');
  const total = Number.parseFloat(
    cart?.cost?.totalAmount?.amount ??
      cart?.cost?.subtotalAmount?.amount ??
      '0',
  );
  const savings = Math.max(0, subtotal - total);
  const effectiveSubtotal = savings > 0.005 ? total : subtotal;

  const freeShipThreshold = BRAND_CONFIG.freeShippingThreshold;
  const amountToFreeShip = Math.max(0, freeShipThreshold - effectiveSubtotal);
  const freeShipProgress = Math.min(
    100,
    (effectiveSubtotal / freeShipThreshold) * 100,
  );

  const nextBundleTier = BRAND_CONFIG.bundleTiers.find(
    (tier) => totalQty < tier.minItems,
  );
  const activeBundleTier = [...BRAND_CONFIG.bundleTiers]
    .reverse()
    .find((tier) => totalQty >= tier.minItems);

  const appliedCodes = (cart?.discountCodes ?? []).filter((d) => d.applicable);

  if (lines.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-linen text-ink-muted">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M6 7h12l1 13H5L6 7Z" />
            <path d="M9 7V5a3 3 0 0 1 6 0v2" />
          </svg>
        </div>
        <h3 className="mt-5 font-serif text-2xl font-semibold text-ink">
          Your bag is empty
        </h3>
        <p className="mt-2 max-w-xs text-sm text-ink-muted">
          Explore organic bamboo &amp; cotton essentials or build a custom
          bundle to save up to 20%.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link
            to="/collections/all"
            onClick={close}
            className="inline-flex items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface transition hover:bg-accent"
          >
            Shop Essentials
          </Link>
          <Link
            to="/l/bridal-party"
            onClick={close}
            className="inline-flex items-center justify-center rounded-full border border-border-strong px-6 py-3 text-sm font-medium text-ink transition hover:border-ink"
          >
            Bridal Sets
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Free Shipping & Bundle Conversion Progress */}
      <div className="border-b border-border bg-canvas px-6 py-3.5">
        <div className="flex items-center justify-between text-xs font-medium text-ink">
          {amountToFreeShip > 0 ? (
            <span>
              Add{' '}
              <strong className="font-semibold text-accent">
                ${amountToFreeShip.toFixed(2)}
              </strong>{' '}
              more for free U.S. shipping
            </span>
          ) : (
            <span className="font-semibold text-sage">
              ✓ You&apos;ve unlocked free U.S. shipping!
            </span>
          )}
          <span className="text-ink-muted">
            {Math.round(freeShipProgress)}%
          </span>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border"
          role="progressbar"
          aria-valuenow={Math.round(freeShipProgress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Free shipping progress"
        >
          <div
            className="h-full rounded-full bg-sage transition-all duration-300"
            style={{width: `${freeShipProgress}%`}}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs">
          {activeBundleTier ? (
            <span className="inline-flex items-center gap-1 font-medium text-sage">
              ✓ Bundle savings unlocked: {activeBundleTier.label}
            </span>
          ) : nextBundleTier ? (
            <span className="text-ink-muted">
              Add{' '}
              <strong className="text-ink">
                {nextBundleTier.minItems - totalQty} more{' '}
                {nextBundleTier.minItems - totalQty === 1 ? 'item' : 'items'}
              </strong>{' '}
              for {nextBundleTier.discountPercent}% bundle savings
            </span>
          ) : null}
        </div>
      </div>

      {/* Scrollable Line Items */}
      <ul className="flex-1 divide-y divide-border overflow-y-auto px-6">
        {lines.map((line) => {
          if (!line || !('merchandise' in line) || !line.merchandise) {
            return null;
          }
          const {id, merchandise, quantity, cost, isOptimistic} = line;
          const prevQty = Math.max(0, quantity - 1);
          const nextQty = quantity + 1;

          return (
            <li key={id} className="flex gap-4 py-5">
              {merchandise.image && (
                <Link
                  to={`/products/${merchandise.product.handle}`}
                  onClick={close}
                  className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-linen"
                >
                  <Image
                    data={merchandise.image}
                    width={160}
                    height={192}
                    sizes="80px"
                    alt={merchandise.image.altText || merchandise.product.title}
                    className="h-full w-full object-cover"
                  />
                </Link>
              )}

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/products/${merchandise.product.handle}`}
                      onClick={close}
                      className="block truncate text-sm font-medium text-ink hover:text-accent"
                    >
                      {merchandise.product.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {merchandise.selectedOptions
                        .filter((opt) => opt.value !== 'Default Title')
                        .map((opt) => opt.value)
                        .join(' · ')}
                    </p>
                    {line.attributes?.length > 0 && (
                      <p className="mt-1 text-[11px] text-accent">
                        {line.attributes
                          .filter((a) => a.value)
                          .map((a) => `${a.key}: ${a.value}`)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-sm font-semibold text-ink">
                    {cost?.totalAmount && (
                      <Money as="span" data={cost.totalAmount} />
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-full border border-border">
                    <CartForm
                      route="/cart"
                      action={CartForm.ACTIONS.LinesUpdate}
                      inputs={{lines: [{id, quantity: prevQty}]}}
                    >
                      <button
                        type="submit"
                        disabled={Boolean(isOptimistic) || quantity <= 1}
                        aria-label="Decrease quantity"
                        className="flex h-7 w-8 cursor-pointer items-center justify-center text-sm text-ink disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        −
                      </button>
                    </CartForm>
                    <span className="min-w-6 text-center text-xs font-medium text-ink">
                      {quantity}
                    </span>
                    <CartForm
                      route="/cart"
                      action={CartForm.ACTIONS.LinesUpdate}
                      inputs={{lines: [{id, quantity: nextQty}]}}
                    >
                      <button
                        type="submit"
                        disabled={Boolean(isOptimistic)}
                        aria-label="Increase quantity"
                        className="flex h-7 w-8 cursor-pointer items-center justify-center text-sm text-ink disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +
                      </button>
                    </CartForm>
                  </div>

                  <CartForm
                    route="/cart"
                    action={CartForm.ACTIONS.LinesRemove}
                    inputs={{lineIds: [id]}}
                  >
                    <button
                      type="submit"
                      disabled={Boolean(isOptimistic)}
                      className="cursor-pointer text-xs text-ink-muted underline underline-offset-4 transition hover:text-accent disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </CartForm>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Promo Code + Sticky Checkout Footer */}
      <div className="border-t border-border bg-canvas px-6 py-4">
        {/* Applied Discount Pills */}
        {appliedCodes.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {appliedCodes.map((d) => (
              <CartForm
                key={d.code}
                route="/cart"
                action={CartForm.ACTIONS.DiscountCodesUpdate}
                inputs={{
                  discountCodes: appliedCodes
                    .map((c) => c.code)
                    .filter((c) => c !== d.code),
                }}
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-xs font-semibold text-sage">
                  {d.code}
                  <button
                    type="submit"
                    aria-label={`Remove promo code ${d.code}`}
                    className="cursor-pointer opacity-75 hover:opacity-100"
                  >
                    ×
                  </button>
                </span>
              </CartForm>
            ))}
          </div>
        )}

        {/* Promo Code Input */}
        <details className="mb-3 text-xs">
          <summary className="cursor-pointer font-medium text-ink-muted hover:text-ink">
            Have a promo or bridal code?
          </summary>
          <CartForm
            route="/cart"
            action={CartForm.ACTIONS.DiscountCodesUpdate}
            inputs={{
              discountCodes: appliedCodes.map((d) => d.code),
            }}
          >
            {(fetcher) => (
              <div className="mt-2 flex gap-2">
                <label htmlFor="cart-discount-code" className="sr-only">
                  Promo code
                </label>
                <input
                  id="cart-discount-code"
                  ref={discountInputRef}
                  type="text"
                  name="discountCode"
                  placeholder="Enter code"
                  className="flex-1 rounded-full border border-border-strong bg-surface px-3.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={fetcher.state !== 'idle'}
                  onClick={() => {
                    if (discountInputRef.current) {
                      setTimeout(() => {
                        if (discountInputRef.current) {
                          discountInputRef.current.value = '';
                        }
                      }, 50);
                    }
                  }}
                  className="cursor-pointer rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-surface transition hover:bg-accent disabled:opacity-50"
                >
                  Apply
                </button>
              </div>
            )}
          </CartForm>
        </details>

        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Subtotal</span>
            <span
              className={
                savings > 0.005
                  ? 'text-sm text-ink-muted'
                  : 'text-base font-semibold text-ink'
              }
            >
              {cart?.cost?.subtotalAmount ? (
                <Money as="span" data={cart.cost.subtotalAmount} />
              ) : (
                '—'
              )}
            </span>
          </div>
          {savings > 0.005 && (
            <>
              <div className="flex items-center justify-between text-xs font-medium text-sage">
                <span>Automatic Bundle Savings</span>
                <span>−${savings.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-1.5">
                <span className="font-medium text-ink">Estimated Total</span>
                <span className="text-base font-semibold text-ink">
                  {cart?.cost?.totalAmount ? (
                    <Money as="span" data={cart.cost.totalAmount} />
                  ) : (
                    `$${total.toFixed(2)}`
                  )}
                </span>
              </div>
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Taxes &amp; shipping calculated at checkout.
        </p>

        {cart?.checkoutUrl && (
          <a
            href={cart.checkoutUrl}
            className="mt-4 flex w-full items-center justify-center rounded-full bg-accent px-6 py-3.5 text-sm font-semibold text-surface transition hover:bg-accent-hover"
          >
            Checkout Securely
          </a>
        )}

        <p className="mt-3 text-center text-[11px] tracking-wide text-ink-muted">
          Shop Pay · Apple Pay · All Major Cards · Free U.S. Shipping $
          {BRAND_CONFIG.freeShippingThreshold}+
        </p>
      </div>
    </div>
  );
}
