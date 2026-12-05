import {Link} from 'react-router';
import type {FooterQuery, HeaderQuery} from 'storefrontapi.generated';
import {BRAND_CONFIG} from '~/config/brand';

interface FooterProps {
  footer: Promise<FooterQuery | null>;
  header: HeaderQuery;
  publicStoreDomain: string;
}

export function Footer(_props: FooterProps) {
  return (
    <footer className="mt-24 border-t border-border bg-ink text-canvas">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5">
          <Link
            to="/"
            className="font-serif text-3xl font-semibold tracking-[0.06em] uppercase text-surface"
          >
            {BRAND_CONFIG.name}
          </Link>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-canvas/75">
            {BRAND_CONFIG.tagline}
          </p>
          <p className="mt-3 text-xs tracking-wide text-canvas/55">
            {BRAND_CONFIG.locationNote}
          </p>
        </div>

        <div className="md:col-span-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-canvas/60">
            Shop
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-canvas/85">
            <li>
              <Link to="/collections/all" className="transition hover:text-surface">
                Shop All Essentials
              </Link>
            </li>
            <li>
              <Link to="/collections" className="transition hover:text-surface">
                Browse Collections
              </Link>
            </li>
            <li>
              <Link to="/l/bridal-party" className="transition hover:text-surface">
                Bridal Party Packages
              </Link>
            </li>
            <li>
              <Link to="/l/essentials-bundle" className="transition hover:text-surface">
                Build a Bundle
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-canvas/60">
            Care &amp; Promise
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-canvas/85">
            <li>Free U.S. shipping on orders over ${BRAND_CONFIG.freeShippingThreshold}</li>
            <li>Small-batch organic bamboo &amp; cotton</li>
            <li>30-day fit guarantee &amp; easy exchanges</li>
            <li>Plastic-free, recyclable studio packaging</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-canvas/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-canvas/55 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {BRAND_CONFIG.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/policies/privacy-policy" className="hover:text-surface">
              Privacy
            </Link>
            <Link to="/policies/shipping-policy" className="hover:text-surface">
              Shipping
            </Link>
            <Link to="/policies/refund-policy" className="hover:text-surface">
              Returns
            </Link>
            <Link to="/policies/terms-of-service" className="hover:text-surface">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
