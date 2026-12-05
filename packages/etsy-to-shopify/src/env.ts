import fs from 'node:fs';
import path from 'node:path';

export interface EtsyTokenCache {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_at?: number; // epoch ms
  scope?: string;
}

function findWorkspaceRoot(startDir: string): string {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 6; i++) {
    if (
      fs.existsSync(path.join(dir, 'pnpm-workspace.yaml')) ||
      fs.existsSync(path.join(dir, '.env')) ||
      fs.existsSync(path.join(dir, '.git'))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(startDir);
}

export const WORKSPACE_ROOT = findWorkspaceRoot(process.cwd());

export function loadEnv(): void {
  const candidates = [
    path.join(WORKSPACE_ROOT, '.env'),
    path.join(process.cwd(), '.env'),
  ];
  const seen = new Set<string>();

  for (const filePath of candidates) {
    if (seen.has(filePath) || !fs.existsSync(filePath)) continue;
    seen.add(filePath);
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env) || process.env[key] === '') {
        process.env[key] = value;
      }
    }
  }
}

export function getTokenCachePath(): string {
  return path.join(WORKSPACE_ROOT, '.etsy-tokens.json');
}

export function readEtsyTokenCache(): EtsyTokenCache | null {
  const tokenPath = getTokenCachePath();
  if (!fs.existsSync(tokenPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(tokenPath, 'utf8')) as EtsyTokenCache;
  } catch {
    return null;
  }
}

export function writeEtsyTokenCache(cache: EtsyTokenCache): void {
  const tokenPath = getTokenCachePath();
  fs.writeFileSync(tokenPath, JSON.stringify(cache, null, 2) + '\n', {
    mode: 0o600,
  });
}

export function getEtsyApiKeyHeader(): string {
  const keystring = process.env.ETSY_API_KEYSTRING?.trim();
  const sharedSecret = process.env.ETSY_API_SHARED_SECRET?.trim();
  if (!keystring) {
    throw new Error(
      'Missing ETSY_API_KEYSTRING in .env. Register an app at https://www.etsy.com/developers/your-apps',
    );
  }
  if (!sharedSecret) {
    throw new Error(
      'Missing ETSY_API_SHARED_SECRET in .env. Etsy API v3 requires x-api-key formatted as <keystring>:<shared_secret>.',
    );
  }
  return `${keystring}:${sharedSecret}`;
}

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num: string) =>
      String.fromCharCode(Number.parseInt(num, 10)),
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
}
