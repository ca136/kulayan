import {Suspense} from 'react';
import {Await, Form} from 'react-router';
import type {
  CartApiQueryFragment,
  FooterQuery,
  HeaderQuery,
} from 'storefrontapi.generated';
import {Aside, useAside} from '~/components/Aside';
import {Footer} from '~/components/Footer';
import {Header, MobileNavMenu} from '~/components/Header';
import {CartDrawerContent} from '~/components/CartDrawerContent';

interface PageLayoutProps {
  cart: Promise<CartApiQueryFragment | null>;
  footer: Promise<FooterQuery | null>;
  header: HeaderQuery;
  isLoggedIn: Promise<boolean>;
  publicStoreDomain: string;
  children?: React.ReactNode;
}

export function PageLayout({
  cart,
  children = null,
  footer,
  header,
  isLoggedIn,
  publicStoreDomain,
}: PageLayoutProps) {
  return (
    <Aside.Provider>
      <CartAside cart={cart} />
      <SearchAside />
      <MobileMenuAside />
      <div className="flex min-h-svh flex-col">
        <Header
          header={header}
          cart={cart}
          isLoggedIn={isLoggedIn}
          publicStoreDomain={publicStoreDomain}
        />
        <main className="flex-1">{children}</main>
        <Footer
          footer={footer}
          header={header}
          publicStoreDomain={publicStoreDomain}
        />
      </div>
    </Aside.Provider>
  );
}

function CartAside({cart}: {cart: PageLayoutProps['cart']}) {
  return (
    <Aside type="cart" heading="Your Bag" side="right">
      <Suspense
        fallback={
          <div className="p-6 text-sm text-ink-muted">Loading your bag...</div>
        }
      >
        <Await resolve={cart}>
          {(resolvedCart) => <CartDrawerContent cart={resolvedCart} />}
        </Await>
      </Suspense>
    </Aside>
  );
}

function SearchAside() {
  const {close} = useAside();
  return (
    <Aside type="search" heading="Search" side="right">
      <div className="p-6">
        <Form action="/search" method="get" onSubmit={close}>
          <label htmlFor="drawer-search" className="sr-only">
            Search essentials
          </label>
          <div className="flex gap-2">
            <input
              id="drawer-search"
              name="q"
              type="search"
              placeholder="Search kimono robes, boybriefs, blackberry, wrap top..."
              className="flex-1 rounded-full border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface transition hover:bg-accent"
            >
              Go
            </button>
          </div>
        </Form>

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Popular Searches
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {['Kimono', 'Bamboo', 'Organic Cotton', 'Bridal', 'Wrap Top', 'Undies'].map(
              (term) => (
                <a
                  key={term}
                  href={`/search?q=${encodeURIComponent(term)}`}
                  onClick={close}
                  className="rounded-full border border-border bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-ink"
                >
                  {term}
                </a>
              ),
            )}
          </div>
        </div>
      </div>
    </Aside>
  );
}

function MobileMenuAside() {
  return (
    <Aside type="mobile" heading="Menu" side="left">
      <MobileNavMenu />
    </Aside>
  );
}
