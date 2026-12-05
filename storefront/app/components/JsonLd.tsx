import {useNonce} from '@shopify/hydrogen';

/**
 * CSP-safe JSON-LD structured data script tag for Search Engines & AI Shopping Agents.
 * Escapes `<` to `\u003c` so user/catalog strings can never break out of `<script>`.
 */
export function JsonLd({data}: {data: Record<string, unknown>}) {
  const nonce = useNonce();
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');

  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{__html: safeJson}}
    />
  );
}
