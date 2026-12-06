import {useEffect} from 'react';
import {useAnalytics} from '@shopify/hydrogen';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Strips Shopify GID prefix (`gid://shopify/Product/123` -> `123`) so Meta
 * Dynamic Product Ads & Google Merchant feeds match catalog IDs cleanly.
 */
function toNumericShopifyId(gid?: string | null): string {
  if (!gid) return '';
  const parts = gid.split('/');
  return parts[parts.length - 1] || gid;
}

/**
 * Loads third-party tracking scripts after `window.load` (+ idle) or first user
 * interaction (whichever happens first) so mobile LCP/hero assets never compete
 * for 4G bandwidth, while queued `fbq` / `dataLayer` events flush immediately.
 */
function scheduleIdleScriptLoad(loadFn: () => void) {
  let loaded = false;
  let timerId: ReturnType<typeof globalThis.setTimeout> | undefined;
  let idleId: number | undefined;

  const trigger = () => {
    if (loaded) return;
    loaded = true;
    cleanup();
    loadFn();
  };

  const events: Array<keyof WindowEventMap> = [
    'pointerdown',
    'keydown',
    'scroll',
  ];

  const onWindowLoad = () => {
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(trigger, {timeout: 1500});
    } else {
      timerId = globalThis.setTimeout(trigger, 500);
    }
  };

  const cleanup = () => {
    for (const evt of events) {
      window.removeEventListener(evt, trigger);
    }
    window.removeEventListener('load', onWindowLoad);
    if (timerId !== undefined) globalThis.clearTimeout(timerId);
    if (
      idleId !== undefined &&
      typeof window.cancelIdleCallback === 'function'
    ) {
      window.cancelIdleCallback(idleId);
    }
  };

  for (const evt of events) {
    window.addEventListener(evt, trigger, {once: true, passive: true});
  }

  if (document.readyState === 'complete') {
    onWindowLoad();
  } else {
    window.addEventListener('load', onWindowLoad, {once: true});
    // Safety fallback if a third-party subresource delays window.load
    timerId = globalThis.setTimeout(trigger, 4500);
  }

  return cleanup;
}

/**
 * Lightweight, idle-deferred ad analytics bridge for paid traffic.
 * Subscribes to Hydrogen's native Analytics.Provider events and forwards
 * PageView, ViewContent, AddToCart, and ViewCart to Meta Pixel and/or GA4
 * ONLY when PUBLIC_META_PIXEL_ID or PUBLIC_GA4_MEASUREMENT_ID are configured.
 *
 * Checkout & Purchase attribution + server-side Conversions API (CAPI) are
 * handled natively by Shopify's official Facebook & Instagram and Google &
 * YouTube channels (zero extra JS on storefront).
 */
export function MarketingPixels({
  metaPixelId,
  ga4MeasurementId,
}: {
  metaPixelId?: string;
  ga4MeasurementId?: string;
}) {
  const {subscribe, register} = useAnalytics();
  const {ready} = register('MarketingPixels');

  useEffect(() => {
    if (!metaPixelId && !ga4MeasurementId) {
      ready();
      return;
    }

    // 1. Initialize queues synchronously so zero early events are ever dropped
    if (metaPixelId && typeof window !== 'undefined' && !window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        if ((fbqFn as any).callMethod) {
          (fbqFn as any).callMethod(...args);
        } else {
          (fbqFn as any).queue.push(args);
        }
      };
      (fbqFn as any).queue = [];
      (fbqFn as any).loaded = true;
      (fbqFn as any).version = '2.0';
      window.fbq = fbqFn;
      window._fbq = fbqFn;
      window.fbq('init', metaPixelId);
    }

    if (ga4MeasurementId && typeof window !== 'undefined' && !window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function (...args: unknown[]) {
        window.dataLayer?.push(args);
      };
      window.gtag('js', new Date());
      window.gtag('config', ga4MeasurementId, {send_page_view: false});
    }

    // 2. Defer actual network script injection until idle or first interaction
    const cancelSchedule = scheduleIdleScriptLoad(() => {
      if (
        metaPixelId &&
        !document.querySelector('script[src*="connect.facebook.net"]')
      ) {
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(script);
      }

      if (
        ga4MeasurementId &&
        !document.querySelector('script[src*="googletagmanager.com/gtag/js"]')
      ) {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}`;
        document.head.appendChild(script);
      }
    });

    // 3. Subscribe to Hydrogen Analytics events
    subscribe('page_viewed', (data) => {
      if (metaPixelId && window.fbq) {
        window.fbq('track', 'PageView');
      }
      if (ga4MeasurementId && window.gtag) {
        window.gtag('event', 'page_view', {page_location: data.url});
      }
    });

    subscribe('product_viewed', (data) => {
      const first = data.products?.[0];
      if (!first) return;
      const numericId = toNumericShopifyId(first.id);
      const value = Number.parseFloat(first.price || '0');
      if (metaPixelId && window.fbq) {
        window.fbq('track', 'ViewContent', {
          content_ids: [numericId],
          content_name: first.title,
          content_type: 'product_group',
          value,
          currency: 'USD',
        });
      }
      if (ga4MeasurementId && window.gtag) {
        window.gtag('event', 'view_item', {
          currency: 'USD',
          value,
          items: [
            {
              item_id: numericId,
              item_name: first.title,
              item_variant: first.variantTitle,
              price: value,
              quantity: 1,
            },
          ],
        });
      }
    });

    subscribe('product_added_to_cart', (data) => {
      const currency = data.cart?.cost?.totalAmount?.currencyCode || 'USD';
      const lines = data.cart?.lines?.nodes ?? [];
      const latestLine = lines[0];
      const value = Number.parseFloat(
        latestLine?.cost?.totalAmount?.amount ||
          data.cart?.cost?.totalAmount?.amount ||
          '0',
      );
      const numericId = toNumericShopifyId(
        latestLine?.merchandise?.product?.id || latestLine?.merchandise?.id,
      );

      if (metaPixelId && window.fbq) {
        window.fbq('track', 'AddToCart', {
          ...(numericId ? {content_ids: [numericId]} : {}),
          ...(latestLine?.merchandise?.product?.title
            ? {content_name: latestLine.merchandise.product.title}
            : {}),
          content_type: 'product_group',
          value,
          currency,
        });
      }
      if (ga4MeasurementId && window.gtag) {
        window.gtag('event', 'add_to_cart', {
          currency,
          value,
          items: latestLine
            ? [
                {
                  item_id: numericId,
                  item_name: latestLine.merchandise?.product?.title,
                  item_variant: latestLine.merchandise?.title,
                  price: value,
                  quantity: latestLine.quantity || 1,
                },
              ]
            : [],
        });
      }
    });

    subscribe('cart_viewed', (data) => {
      if (!ga4MeasurementId || !window.gtag) return;
      const currency = data.cart?.cost?.totalAmount?.currencyCode || 'USD';
      const value = Number.parseFloat(
        data.cart?.cost?.totalAmount?.amount || '0',
      );
      const items = (data.cart?.lines?.nodes ?? []).map((line) => ({
        item_id: toNumericShopifyId(line.merchandise?.product?.id),
        item_name: line.merchandise?.product?.title,
        item_variant: line.merchandise?.title,
        price: Number.parseFloat(line.cost?.totalAmount?.amount || '0'),
        quantity: line.quantity || 1,
      }));
      window.gtag('event', 'view_cart', {currency, value, items});
    });

    ready();
    return cancelSchedule;
  }, [metaPixelId, ga4MeasurementId, subscribe, ready]);

  return null;
}
