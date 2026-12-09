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
    <footer className="cv-auto mt-24 border-t border-border bg-ink text-canvas">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5">
          <div className="flex items-center gap-3.5">
            <img
              src="/kulayan-mark.jpg"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              className="h-11 w-11 rounded-full bg-surface object-cover p-0.5"
            />
            <Link
              to="/"
              className="font-serif text-3xl font-semibold tracking-tight text-surface"
            >
              {BRAND_CONFIG.name}
            </Link>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-canvas/75">
            {BRAND_CONFIG.tagline}
          </p>
          <p className="mt-3 text-xs tracking-wide text-canvas/55">
            {BRAND_CONFIG.locationNote}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-medium text-canvas/80">
            <a
              href={BRAND_CONFIG.social.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-canvas/20 px-3.5 py-1.5 transition hover:border-surface hover:text-surface"
            >
              Instagram ({BRAND_CONFIG.social.instagramHandle})
            </a>
            <a
              href={BRAND_CONFIG.social.etsyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-canvas/20 px-3.5 py-1.5 transition hover:border-surface hover:text-surface"
            >
              Etsy Shop (2,237+ Reviews)
            </a>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-canvas/60">
            Collections
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-canvas/85">
            <li>
              <Link
                to="/collections/kimono-robes"
                className="transition hover:text-surface"
              >
                Kimono Robes
              </Link>
            </li>
            <li>
              <Link
                to="/collections/organic-tops-and-wraps"
                className="transition hover:text-surface"
              >
                Organic Tops &amp; Wraps
              </Link>
            </li>
            <li>
              <Link
                to="/collections/organic-undies"
                className="transition hover:text-surface"
              >
                Organic Undies
              </Link>
            </li>
            <li>
              <Link
                to="/collections/skirts-leggings-and-bridal"
                className="transition hover:text-surface"
              >
                Skirts, Leggings &amp; Bridal
              </Link>
            </li>
            <li>
              <Link
                to="/l/bridal-party"
                className="transition hover:text-surface"
              >
                Bridal Party Packages
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-canvas/60">
            Craft &amp; Policies
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-canvas/85">
            <li>
              Free U.S. shipping on orders over $
              {BRAND_CONFIG.freeShippingThreshold}
            </li>
            <li>67% Bamboo · 28% Organic Cotton · 5% Spandex essentials</li>
            <li>Machine-washable, suitcase-friendly silky kimono robes</li>
            <li>
              14-day returns on regular apparel (intimates &amp; discounted
              kimonos final sale)
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-canvas/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-canvas/55 sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {BRAND_CONFIG.name}. All rights
            reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/pages/contact" className="hover:text-surface">
              Contact
            </Link>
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
