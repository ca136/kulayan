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
 * Lightweight, zero-overhead ad analytics bridge for paid traffic.
 * Subscribes to Hydrogen's native Analytics.Provider events and forwards
 * PageView, ViewContent, and AddToCart to Meta Pixel and/or GA4 ONLY when
 * PUBLIC_META_PIXEL_ID or PUBLIC_GA4_MEASUREMENT_ID are configured.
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

    // Load Meta Pixel asynchronously if configured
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

      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);

      window.fbq('init', metaPixelId);
    }

    // Load GA4 gtag asynchronously if configured
    if (ga4MeasurementId && typeof window !== 'undefined' && !window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function (...args: unknown[]) {
        window.dataLayer?.push(args);
      };
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}`;
      document.head.appendChild(script);

      window.gtag('js', new Date());
      window.gtag('config', ga4MeasurementId, {send_page_view: false});
    }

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
      const value = Number.parseFloat(first.price || '0');
      if (metaPixelId && window.fbq) {
        window.fbq('track', 'ViewContent', {
          content_ids: [first.id],
          content_name: first.title,
          content_type: 'product',
          value,
          currency: 'USD',
        });
      }
      if (ga4MeasurementId && window.gtag) {
        window.gtag('event', 'view_item', {
          currency: 'USD',
          value,
          items: [{item_id: first.id, item_name: first.title, price: value}],
        });
      }
    });

    subscribe('product_added_to_cart', (data) => {
      const value = Number.parseFloat(
        data.cart?.cost?.totalAmount?.amount || '0',
      );
      if (metaPixelId && window.fbq) {
        window.fbq('track', 'AddToCart', {
          value,
          currency: data.cart?.cost?.totalAmount?.currencyCode || 'USD',
        });
      }
      if (ga4MeasurementId && window.gtag) {
        window.gtag('event', 'add_to_cart', {
          value,
          currency: data.cart?.cost?.totalAmount?.currencyCode || 'USD',
        });
      }
    });

    ready();
  }, [metaPixelId, ga4MeasurementId, subscribe, ready]);

  return null;
}
