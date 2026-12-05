import {ServerRouter} from 'react-router';
import {isbot} from 'isbot';
import {renderToReadableStream} from 'react-dom/server';
import {
  createContentSecurityPolicy,
  type HydrogenRouterContextProvider,
} from '@shopify/hydrogen';
import type {EntryContext} from 'react-router';

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  reactRouterContext: EntryContext,
  context: HydrogenRouterContextProvider,
) {
  const extraScriptSrc: string[] = [];
  const extraConnectSrc: string[] = [];
  if (context.env.PUBLIC_META_PIXEL_ID) {
    extraScriptSrc.push('https://connect.facebook.net');
    extraConnectSrc.push('https://www.facebook.com', 'https://connect.facebook.net');
  }
  if (context.env.PUBLIC_GA4_MEASUREMENT_ID) {
    extraScriptSrc.push(
      'https://www.googletagmanager.com',
      'https://googleads.g.doubleclick.net',
    );
    extraConnectSrc.push(
      'https://www.google-analytics.com',
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
      'https://www.googletagmanager.com',
      'https://stats.g.doubleclick.net',
      'https://www.google.com',
    );
  }

  const {nonce, header, NonceProvider} = createContentSecurityPolicy({
    shop: {
      checkoutDomain: context.env.PUBLIC_CHECKOUT_DOMAIN,
      storeDomain: context.env.PUBLIC_STORE_DOMAIN,
    },
    ...(extraScriptSrc.length
      ? {scriptSrc: ["'self'", 'https://cdn.shopify.com', ...extraScriptSrc]}
      : {}),
    ...(extraConnectSrc.length
      ? {
          connectSrc: [
            "'self'",
            'https://monorail-edge.shopifysvc.com',
            ...extraConnectSrc,
          ],
        }
      : {}),
    styleSrc: [
      "'self'",
      "'unsafe-inline'",
      'https://cdn.shopify.com',
      'https://fonts.googleapis.com',
    ],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.shopify.com'],
    imgSrc: [
      "'self'",
      'data:',
      'https://cdn.shopify.com',
      'https://i.etsystatic.com',
      'https://images.unsplash.com',
      ...(context.env.PUBLIC_META_PIXEL_ID ? ['https://www.facebook.com'] : []),
    ],
  });

  const body = await renderToReadableStream(
    <NonceProvider>
      <ServerRouter
        context={reactRouterContext}
        url={request.url}
        nonce={nonce}
      />
    </NonceProvider>,
    {
      nonce,
      signal: request.signal,
      onError(error) {
        console.error(error);
        responseStatusCode = 500;
      },
    },
  );

  if (isbot(request.headers.get('user-agent'))) {
    await body.allReady;
  }

  responseHeaders.set('Content-Type', 'text/html');
  responseHeaders.set('Content-Security-Policy', header);

  return new Response(body, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}
