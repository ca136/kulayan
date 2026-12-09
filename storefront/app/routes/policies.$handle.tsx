import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/policies.$handle';
import {BRAND_CONFIG} from '~/config/brand';
import {
  buildSeoMeta,
  getCanonicalUrl,
  PUBLIC_PAGE_CACHE_HEADERS,
} from '~/lib/seo';

export const headers: Route.HeadersFunction = () => PUBLIC_PAGE_CACHE_HEADERS;

type PolicyKey =
  | 'privacyPolicy'
  | 'shippingPolicy'
  | 'termsOfService'
  | 'refundPolicy';

const HANDLE_TO_KEY: Record<string, PolicyKey> = {
  'privacy-policy': 'privacyPolicy',
  'shipping-policy': 'shippingPolicy',
  'terms-of-service': 'termsOfService',
  'refund-policy': 'refundPolicy',
};

export const meta: Route.MetaFunction = ({data}) => {
  return buildSeoMeta({
    title: `${data?.policy?.title ?? 'Policy'} — ${BRAND_CONFIG.name}`,
    description: `${data?.policy?.title ?? 'Store policy'} for ${BRAND_CONFIG.name}.`,
    url: data?.canonicalUrl ?? '/policies',
  });
};

export async function loader({params, request, context}: Route.LoaderArgs) {
  const key = params.handle ? HANDLE_TO_KEY[params.handle] : undefined;
  if (!key) {
    throw new Response('Policy not found', {status: 404});
  }

  const {storefront} = context;
  const data = await storefront.query(POLICY_QUERY, {
    variables: {
      privacyPolicy: key === 'privacyPolicy',
      shippingPolicy: key === 'shippingPolicy',
      termsOfService: key === 'termsOfService',
      refundPolicy: key === 'refundPolicy',
    },
    cache: storefront.CacheShort(),
  });

  const policy = data.shop?.[key];
  if (!policy) {
    throw new Response('Policy not configured in Shopify Admin', {status: 404});
  }

  return {policy, canonicalUrl: getCanonicalUrl(request.url)};
}

export default function PolicyPage() {
  const {policy} = useLoaderData<typeof loader>();

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="text-xs font-medium text-ink-muted hover:text-ink"
      >
        ← Back to {BRAND_CONFIG.name}
      </Link>
      <h1 className="mt-4 font-serif text-4xl font-semibold text-ink">
        {policy.title}
      </h1>
      <div
        className="product-prose mt-8 text-sm leading-relaxed"
        dangerouslySetInnerHTML={{__html: policy.body}}
      />
    </article>
  );
}

const POLICY_QUERY = `#graphql
  fragment ShopPolicy on ShopPolicy {
    body
    handle
    id
    title
    url
  }
  query Policy(
    $country: CountryCode
    $language: LanguageCode
    $privacyPolicy: Boolean!
    $refundPolicy: Boolean!
    $shippingPolicy: Boolean!
    $termsOfService: Boolean!
  ) @inContext(language: $language, country: $country) {
    shop {
      privacyPolicy @include(if: $privacyPolicy) {
        ...ShopPolicy
      }
      shippingPolicy @include(if: $shippingPolicy) {
        ...ShopPolicy
      }
      termsOfService @include(if: $termsOfService) {
        ...ShopPolicy
      }
      refundPolicy @include(if: $refundPolicy) {
        ...ShopPolicy
      }
    }
  }
` as const;
