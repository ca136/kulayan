import {Analytics, getShopAnalytics, useNonce} from '@shopify/hydrogen';
import {
  Outlet,
  useRouteError,
  isRouteErrorResponse,
  type ShouldRevalidateFunction,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
  Link,
} from 'react-router';
import type {Route} from './+types/root';
import favicon from '~/assets/favicon.svg';
import {FOOTER_QUERY, HEADER_QUERY} from '~/lib/fragments';
import tailwindCss from './styles/tailwind.css?url';
import {PageLayout} from './components/PageLayout';
import {MarketingPixels} from './components/MarketingPixels';
import {JsonLd} from './components/JsonLd';
import {BRAND_CONFIG} from './config/brand';

export type RootLoader = typeof loader;

export const shouldRevalidate: ShouldRevalidateFunction = ({
  formMethod,
  currentUrl,
  nextUrl,
}) => {
  if (formMethod && formMethod !== 'GET') return true;
  if (currentUrl.toString() === nextUrl.toString()) return true;
  return false;
};

export function links() {
  return [
    {rel: 'preconnect', href: 'https://cdn.shopify.com'},
    {rel: 'dns-prefetch', href: 'https://shop.app'},
    {
      rel: 'preload',
      href: '/fonts/lora-normal.woff2',
      as: 'font',
      type: 'font/woff2',
      crossOrigin: 'anonymous' as const,
    },
    {
      rel: 'preload',
      href: '/fonts/plus-jakarta-sans-normal.woff2',
      as: 'font',
      type: 'font/woff2',
      crossOrigin: 'anonymous' as const,
    },
    {rel: 'alternate', type: 'text/plain', title: 'LLMs.txt', href: '/llms.txt'},
    {rel: 'icon', type: 'image/svg+xml', href: favicon},
    {rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png'},
    {rel: 'icon', href: '/favicon.ico', sizes: 'any'},
    {rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png'},
    {rel: 'manifest', href: '/site.webmanifest'},
  ];
}

export async function loader(args: Route.LoaderArgs) {
  const deferredData = loadDeferredData(args);
  const criticalData = await loadCriticalData(args);

  const {storefront, env} = args.context;
  const origin = new URL(args.request.url).origin;

  return {
    ...deferredData,
    ...criticalData,
    origin,
    publicStoreDomain: env.PUBLIC_STORE_DOMAIN,
    marketing: {
      metaPixelId: env.PUBLIC_META_PIXEL_ID,
      ga4MeasurementId: env.PUBLIC_GA4_MEASUREMENT_ID,
    },
    shop: getShopAnalytics({
      storefront,
      publicStorefrontId: env.PUBLIC_STOREFRONT_ID,
    }),
    consent: {
      checkoutDomain: env.PUBLIC_CHECKOUT_DOMAIN,
      storefrontAccessToken: env.PUBLIC_STOREFRONT_API_TOKEN,
      withPrivacyBanner: false,
      country: args.context.storefront.i18n.country,
      language: args.context.storefront.i18n.language,
    },
  };
}

async function loadCriticalData({context}: Route.LoaderArgs) {
  const {storefront} = context;

  const [header] = await Promise.all([
    storefront.query(HEADER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {
        headerMenuHandle: 'main-menu',
      },
    }),
  ]);

  return {header};
}

function loadDeferredData({context}: Route.LoaderArgs) {
  const {storefront, customerAccount, cart} = context;

  const footer = storefront
    .query(FOOTER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {
        footerMenuHandle: 'footer',
      },
    })
    .catch((error: Error) => {
      console.error(error);
      return null;
    });

  return {
    cart: cart.get(),
    isLoggedIn: customerAccount.isLoggedIn(),
    footer,
  };
}

export function Layout({children}: {children?: React.ReactNode}) {
  const nonce = useNonce();

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="theme-color" content="#7a3b5e" />
        <link rel="stylesheet" href={tailwindCss} />
        <Meta />
        <Links />
      </head>
      <body className="overflow-x-clip bg-canvas text-ink antialiased selection:bg-accent-soft selection:text-ink">
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  const data = useRouteLoaderData<RootLoader>('root');

  if (!data) {
    return <Outlet />;
  }

  const siteSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${data.origin}/#organization`,
        name: BRAND_CONFIG.name,
        url: data.origin,
        logo: `${data.origin}/kulayan-mark.jpg`,
        image: `${data.origin}/og-share.jpg`,
        description: BRAND_CONFIG.tagline,
        sameAs: [
          BRAND_CONFIG.social.instagramUrl,
          BRAND_CONFIG.social.etsyUrl,
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${data.origin}/#website`,
        url: data.origin,
        name: BRAND_CONFIG.name,
        publisher: {'@id': `${data.origin}/#organization`},
        potentialAction: {
          '@type': 'SearchAction',
          target: `${data.origin}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <Analytics.Provider
      cart={data.cart}
      shop={data.shop}
      consent={data.consent}
    >
      <JsonLd data={siteSchema} />
      <MarketingPixels
        metaPixelId={data.marketing.metaPixelId}
        ga4MeasurementId={data.marketing.ga4MeasurementId}
      />
      <PageLayout {...data}>
        <Outlet />
      </PageLayout>
    </Analytics.Provider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  let errorMessage = 'Something unexpected happened.';
  let errorStatus = 500;

  if (isRouteErrorResponse(error)) {
    errorMessage = error?.data?.message ?? error.data ?? error.statusText;
    errorStatus = error.status;
  } else if (error instanceof Error) {
    errorMessage = error.message;
  }

  return (
    <main className="mx-auto flex min-h-[70svh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
        Error {errorStatus}
      </p>
      <h1 className="mt-3 text-4xl font-semibold text-ink sm:text-5xl">
        {errorStatus === 404
          ? "We couldn't find that page"
          : 'Something went wrong'}
      </h1>
      <p className="mt-4 text-sm text-ink-muted">{String(errorMessage)}</p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center justify-center rounded-full bg-ink px-7 py-3 text-sm font-medium text-surface transition hover:bg-accent"
      >
        Back to {BRAND_CONFIG.name}
      </Link>
    </main>
  );
}
