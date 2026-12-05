#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Local LAN preview server for the built Hydrogen Oxygen bundle (`dist/server/index.js`).
 * Runs on standard Node.js `http` + `fetch`, making it easy to preview on phones/tablets
 * across your local Wi-Fi network and compatible with corporate/local HTTP proxies.
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CLIENT_DIR = path.join(ROOT, 'dist', 'client');
const SERVER_ENTRY = path.join(ROOT, 'dist', 'server', 'index.js');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function loadDotEnv(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

// Lightweight in-memory Web Cache API implementation for Node preview.
// Stores buffered bytes so repeated/concurrent cache hits never throw "Body already consumed".
if (typeof globalThis.caches === 'undefined') {
  const stores = new Map();
  globalThis.caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async match(req) {
          const key = typeof req === 'string' ? req : req.url;
          const hit = store.get(key);
          if (!hit) return undefined;
          return new Response(hit.body, {
            status: hit.status,
            statusText: hit.statusText,
            headers: new Headers(hit.headers),
          });
        },
        async put(req, res) {
          const key = typeof req === 'string' ? req : req.url;
          const body = Buffer.from(await res.clone().arrayBuffer());
          const headers = Array.from(res.headers.entries());
          if (store.size > 200) {
            const oldest = store.keys().next().value;
            store.delete(oldest);
          }
          store.set(key, {
            body,
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        },
        async delete(req) {
          const key = typeof req === 'string' ? req : req.url;
          return store.delete(key);
        },
      };
    },
  };
}

if (!fs.existsSync(SERVER_ENTRY)) {
  console.error(
    'Missing dist/server/index.js. Run `pnpm build` before starting the LAN preview server.',
  );
  process.exit(1);
}

const env = {
  SESSION_SECRET: 'local-preview-secret',
  PUBLIC_STORE_DOMAIN: 'mock.shop',
  ...loadDotEnv(path.join(ROOT, '.env')),
  ...Object.fromEntries(
    Object.entries(process.env).filter(
      ([k]) => k.startsWith('PUBLIC_') || k.startsWith('PRIVATE_') || k === 'SESSION_SECRET',
    ),
  ),
};

const serverModule = await import(pathToFileURL(SERVER_ENTRY).href);
const workerHandler = serverModule.default;

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const addrs = [];
  for (const list of Object.values(nets)) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        addrs.push(net.address);
      }
    }
  }
  return addrs;
}

function tryServeStatic(reqPath, res) {
  const decoded = decodeURIComponent(reqPath.split('?')[0]);
  if (decoded === '/' || decoded.includes('..')) return false;
  const candidate = path.join(CLIENT_DIR, decoded);
  if (!candidate.startsWith(CLIENT_DIR)) return false;
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
    return false;
  }

  const ext = path.extname(candidate).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': decoded.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=3600',
  });
  fs.createReadStream(candidate).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = req.url || '/';
    if ((req.method === 'GET' || req.method === 'HEAD') && tryServeStatic(reqUrl, res)) {
      return;
    }

    const hostHeader = req.headers.host || `localhost:${PORT}`;
    const fullUrl = `http://${hostHeader}${reqUrl}`;

    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) {
        for (const item of v) headers.append(k, item);
      } else {
        headers.set(k, v);
      }
    }

    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    let body;
    if (hasBody) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      body = Buffer.concat(chunks);
    }

    const webRequest = new Request(fullUrl, {
      method: req.method,
      headers,
      ...(hasBody ? {body, duplex: 'half'} : {}),
    });

    const executionContext = {
      waitUntil(promise) {
        Promise.resolve(promise).catch((err) => console.error('[waitUntil]', err));
      },
      passThroughOnException() {},
    };

    const webResponse = await workerHandler.fetch(webRequest, env, executionContext);

    const outHeaders = {};
    const setCookies =
      typeof webResponse.headers.getSetCookie === 'function'
        ? webResponse.headers.getSetCookie()
        : [];
    for (const [k, v] of webResponse.headers.entries()) {
      if (k.toLowerCase() === 'set-cookie') continue;
      outHeaders[k] = v;
    }
    if (setCookies.length > 0) {
      outHeaders['set-cookie'] = setCookies;
    }

    res.writeHead(webResponse.status, outHeaders);
    if (webResponse.body) {
      const buf = Buffer.from(await webResponse.arrayBuffer());
      res.end(buf);
    } else {
      res.end();
    }
  } catch (err) {
    console.error('[lan-preview]', err);
    if (!res.headersSent) {
      res.writeHead(500, {'Content-Type': 'text/plain'});
    }
    res.end('Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\nKulayan Storefront LAN Preview running:`);
  console.log(`  Local:   http://localhost:${PORT}/`);
  for (const ip of getLanAddresses()) {
    console.log(`  Network: http://${ip}:${PORT}/`);
  }
  console.log('');
});
/* eslint-enable no-console */
