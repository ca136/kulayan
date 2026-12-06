import crypto from 'node:crypto';
import http from 'node:http';
import {
  EtsyTokenCache,
  readEtsyTokenCache,
  writeEtsyTokenCache,
} from '../env.js';

const ETSY_AUTHORIZE_URL = 'https://www.etsy.com/oauth/connect';
const ETSY_TOKEN_URL = 'https://openapi.etsy.com/v3/public/oauth/token';

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = base64UrlEncode(crypto.randomBytes(32));
  const challenge = base64UrlEncode(
    crypto.createHash('sha256').update(verifier).digest(),
  );
  return { verifier, challenge };
}

export async function refreshEtsyToken(
  refreshToken: string,
  clientId: string,
  existingScope?: string,
): Promise<EtsyTokenCache> {
  const res = await fetch(ETSY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: clientId,
      refresh_token: refreshToken,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Etsy token refresh failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    token_type?: string;
    expires_in?: number;
  };

  const cache: EtsyTokenCache = {
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type ?? 'Bearer',
    expires_at: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    scope: existingScope,
  };
  writeEtsyTokenCache(cache);
  return cache;
}

export async function getValidEtsyAccessToken(): Promise<string | null> {
  const envToken = process.env.ETSY_ACCESS_TOKEN?.trim();
  const cached = readEtsyTokenCache();

  if (cached?.access_token) {
    const bufferMs = 60_000;
    const isExpired =
      typeof cached.expires_at === 'number' &&
      Date.now() + bufferMs >= cached.expires_at;

    if (!isExpired) {
      return cached.access_token;
    }

    const clientId = process.env.ETSY_API_KEYSTRING?.trim();
    if (cached.refresh_token && clientId) {
      const refreshed = await refreshEtsyToken(
        cached.refresh_token,
        clientId,
        cached.scope,
      );
      return refreshed.access_token;
    }
  }

  return envToken || null;
}

export async function runEtsyPkceOAuth(options?: {
  scopes?: string[];
  redirectUri?: string;
}): Promise<EtsyTokenCache> {
  const clientId = process.env.ETSY_API_KEYSTRING?.trim();
  if (!clientId) {
    throw new Error('Missing ETSY_API_KEYSTRING in .env');
  }

  const redirectUri =
    options?.redirectUri ??
    process.env.ETSY_REDIRECT_URI?.trim() ??
    'http://localhost:3456/callback';
  const parsedRedirect = new URL(redirectUri);
  const port = Number(parsedRedirect.port || 3456);
  const callbackPath = parsedRedirect.pathname || '/callback';

  const scopes = options?.scopes ?? ['listings_r', 'listings_w', 'shops_r'];
  const { verifier, challenge } = createPkcePair();
  const state = base64UrlEncode(crypto.randomBytes(16));

  const authUrl = new URL(ETSY_AUTHORIZE_URL);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', scopes.join(' '));
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  console.log('\nOpen this URL in your browser to authorize Etsy access:\n');
  console.log(`  ${authUrl.toString()}\n`);
  console.log(`Waiting for OAuth callback on ${redirectUri} ...`);

  const authCode = await new Promise<string>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (!req.url) return;
      const reqUrl = new URL(req.url, `http://localhost:${port}`);
      if (reqUrl.pathname !== callbackPath) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const error = reqUrl.searchParams.get('error');
      const code = reqUrl.searchParams.get('code');
      const returnedState = reqUrl.searchParams.get('state');

      if (error) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end(`<h2>Etsy OAuth error: ${error}</h2><p>You may close this tab.</p>`);
        server.close();
        reject(new Error(`Etsy OAuth error: ${error}`));
        return;
      }

      if (!code || returnedState !== state) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end('<h2>Invalid OAuth state or missing code.</h2>');
        server.close();
        reject(new Error('Invalid OAuth state or missing authorization code'));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        '<h2>Etsy authorization complete!</h2><p>You can close this tab and return to your terminal.</p>',
      );
      server.close();
      resolve(code);
    });

    server.on('error', (err) => reject(err));
    server.listen(port);
  });

  const tokenRes = await fetch(ETSY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code: authCode,
      code_verifier: verifier,
    }),
  });

  if (!tokenRes.ok) {
    const body = await tokenRes.text();
    throw new Error(`Etsy token exchange failed (${tokenRes.status}): ${body}`);
  }

  const data = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    token_type?: string;
    expires_in?: number;
  };

  const cache: EtsyTokenCache = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: data.token_type ?? 'Bearer',
    expires_at: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    scope: scopes.join(' '),
  };

  writeEtsyTokenCache(cache);
  return cache;
}
