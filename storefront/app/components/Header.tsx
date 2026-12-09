import {Suspense} from 'react';
import {Await, NavLink, useAsyncValue} from 'react-router';
import {
  type CartViewPayload,
  useAnalytics,
  useOptimisticCart,
} from '@shopify/hydrogen';
import type {CartApiQueryFragment, HeaderQuery} from 'storefrontapi.generated';
import {useAside} from '~/components/Aside';
import {BRAND_CONFIG} from '~/config/brand';

interface HeaderProps {
  header: HeaderQuery;
  cart: Promise<CartApiQueryFragment | null>;
  isLoggedIn: Promise<boolean>;
  publicStoreDomain: string;
}

export function Header({cart}: HeaderProps) {
  const {open} = useAside();

  return (
    <div className="sticky top-0 z-30">
      {/* Subtle Jewel-Tone Signature Bar inspired by Kulayan's official banner */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-[linear-gradient(90deg,#2d8b96,#7a3b5e,#a93769,#cf6435)]"
      />
      {/* Compact Conversion Announcement Bar */}
      <div className="bg-ink px-4 py-2 text-center text-[11px] font-medium leading-snug tracking-wide text-canvas sm:text-xs">
        <span>{BRAND_CONFIG.announcement}</span>
      </div>

      {/* Main Sticky Navigation Bar */}
      <header className="border-b border-border/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Mobile Menu Button + Desktop Nav */}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => open('mobile')}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-ink transition hover:bg-linen md:hidden"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>

            <NavLink
              to="/"
              prefetch="intent"
              className="shrink-0 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[2rem]"
            >
              {BRAND_CONFIG.name}
            </NavLink>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-6 md:flex lg:gap-7"
            >
              {BRAND_CONFIG.navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  prefetch="intent"
                  className={({isActive}) =>
                    `whitespace-nowrap text-sm font-medium transition ${
                      isActive
                        ? 'text-accent underline decoration-accent/50 underline-offset-8'
                        : 'text-ink-muted hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right: Search + Cart */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => open('search')}
              aria-label="Search catalog"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-ink-muted transition hover:bg-linen hover:text-ink"
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </button>

            <CartToggle cart={cart} />
          </div>
        </div>
      </header>
    </div>
  );
}

function CartBadge({count}: {count: number | null}) {
  const {open} = useAside();
  const {publish, shop, cart, prevCart} = useAnalytics();

  return (
    <button
      type="button"
      onClick={() => {
        open('cart');
        publish('cart_viewed', {
          cart,
          prevCart,
          shop,
          url: window.location.href || '',
        } as CartViewPayload);
      }}
      aria-label={`Bag, ${count ?? 0} ${count === 1 ? 'item' : 'items'}`}
      className="relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-ink transition hover:border-ink"
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <path d="M6 7h12l1 13H5L6 7Z" />
        <path d="M9 7V5a3 3 0 0 1 6 0v2" />
      </svg>
      <span className="hidden sm:inline">Bag</span>
      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-semibold leading-none text-surface">
        {count ?? 0}
      </span>
    </button>
  );
}

function CartToggle({cart}: Pick<HeaderProps, 'cart'>) {
  return (
    <Suspense fallback={<CartBadge count={null} />}>
      <Await resolve={cart}>
        <CartBanner />
      </Await>
    </Suspense>
  );
}

function CartBanner() {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cart = useOptimisticCart(originalCart);
  return <CartBadge count={cart?.totalQuantity ?? 0} />;
}

export function MobileNavMenu() {
  const {close} = useAside();

  return (
    <nav aria-label="Mobile navigation" className="flex flex-col gap-1 p-6">
      {BRAND_CONFIG.navLinks.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          prefetch="intent"
          onClick={close}
          className={({isActive}) =>
            `rounded-xl px-4 py-3 text-base font-medium transition ${
              isActive
                ? 'bg-accent-soft text-accent'
                : 'text-ink hover:bg-linen'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
      <div className="mt-6 rounded-2xl bg-linen p-4 text-xs leading-relaxed text-ink-muted">
        <p className="font-semibold text-ink">{BRAND_CONFIG.ratingSummary.score} ★ Rated Shop</p>
        <p className="mt-1">{BRAND_CONFIG.ratingSummary.countLabel}</p>
        <p className="mt-2">{BRAND_CONFIG.locationNote}</p>
      </div>
    </nav>
  );
}
