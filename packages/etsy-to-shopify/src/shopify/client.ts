import type { PlannedCollection, PlannedProduct } from '../types.js';

interface ShopifyTokenState {
  token: string;
  expiresAt?: number;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{
    message: string;
    extensions?: { code?: string };
  }>;
  extensions?: {
    cost?: {
      throttleStatus?: {
        currentlyAvailable: number;
        restoreRate: number;
      };
    };
  };
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ShopifyAdminClient {
  private readonly shopDomain: string;
  private readonly apiVersion: string;
  private tokenState: ShopifyTokenState | null = null;

  constructor(options?: { shopDomain?: string; apiVersion?: string }) {
    const rawDomain =
      options?.shopDomain ?? process.env.SHOPIFY_SHOP_DOMAIN?.trim();
    if (!rawDomain) {
      throw new Error(
        'Missing SHOPIFY_SHOP_DOMAIN in .env (e.g., kulayan.myshopify.com)',
      );
    }
    this.shopDomain = rawDomain
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');
    this.apiVersion =
      options?.apiVersion ?? process.env.SHOPIFY_API_VERSION?.trim() ?? '2026-01';
  }

  /**
   * Obtains a valid Admin API access token.
   * Prefers 2026 Shopify Dev Dashboard Client Credentials Grant (client_id + client_secret),
   * and falls back to legacy static SHOPIFY_ACCESS_TOKEN if configured.
   */
  async getAccessToken(): Promise<string> {
    if (
      this.tokenState &&
      (!this.tokenState.expiresAt || Date.now() + 60_000 < this.tokenState.expiresAt)
    ) {
      return this.tokenState.token;
    }

    const clientId = process.env.SHOPIFY_CLIENT_ID?.trim();
    const clientSecret = process.env.SHOPIFY_CLIENT_SECRET?.trim();
    if (clientId && clientSecret) {
      const res = await fetch(
        `https://${this.shopDomain}/admin/oauth/access_token`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            grant_type: 'client_credentials',
          }),
        },
      );

      if (!res.ok) {
        const body = await res.text();
        throw new Error(
          `Shopify client_credentials token exchange failed (${res.status}): ${body}`,
        );
      }

      const data = (await res.json()) as {
        access_token: string;
        expires_in?: number;
      };
      this.tokenState = {
        token: data.access_token,
        expiresAt: data.expires_in
          ? Date.now() + data.expires_in * 1000
          : Date.now() + 23 * 3600 * 1000,
      };
      return this.tokenState.token;
    }

    const staticToken = process.env.SHOPIFY_ACCESS_TOKEN?.trim();
    if (staticToken) {
      this.tokenState = { token: staticToken };
      return staticToken;
    }

    throw new Error(
      'Missing Shopify credentials. Set SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET (Dev Dashboard) or SHOPIFY_ACCESS_TOKEN in .env.',
    );
  }

  async graphql<T>(
    query: string,
    variables?: Record<string, unknown>,
    attempt = 1,
  ): Promise<T> {
    const token = await this.getAccessToken();
    const res = await fetch(
      `https://${this.shopDomain}/admin/api/${this.apiVersion}/graphql.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token,
        },
        body: JSON.stringify({ query, variables }),
      },
    );

    if (res.status === 429 && attempt <= 5) {
      await sleep(1000 * attempt);
      return this.graphql<T>(query, variables, attempt + 1);
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Shopify GraphQL HTTP ${res.status}: ${text}`);
    }

    const json = (await res.json()) as GraphQLResponse<T>;
    const throttled = json.errors?.some(
      (e) => e.extensions?.code === 'THROTTLED',
    );
    if (throttled && attempt <= 5) {
      await sleep(1000 * attempt);
      return this.graphql<T>(query, variables, attempt + 1);
    }

    if (json.errors?.length) {
      throw new Error(
        `Shopify GraphQL errors: ${json.errors.map((e) => e.message).join('; ')}`,
      );
    }

    if (!json.data) {
      throw new Error('Shopify GraphQL returned empty data');
    }

    // Gentle pacing if throttle bucket is running low
    const available = json.extensions?.cost?.throttleStatus?.currentlyAvailable;
    if (typeof available === 'number' && available < 200) {
      await sleep(1000);
    }

    return json.data;
  }

  async getPrimaryLocationId(): Promise<string> {
    const override = process.env.SHOPIFY_LOCATION_ID?.trim();
    if (override) return override;

    const data = await this.graphql<{
      locations: {
        nodes: Array<{ id: string; name: string; isActive: boolean }>;
      };
    }>(`
      query GetLocations {
        locations(first: 10) {
          nodes {
            id
            name
            isActive
          }
        }
      }
    `);

    const active = data.locations.nodes.find((l) => l.isActive) ?? data.locations.nodes[0];
    if (!active) {
      throw new Error('No Shopify locations found on this store.');
    }
    return active.id;
  }

  async getPublications(): Promise<Array<{ id: string; name: string }>> {
    const data = await this.graphql<{
      publications: { nodes: Array<{ id: string; name: string }> };
    }>(`
      query GetPublications {
        publications(first: 20) {
          nodes {
            id
            name
          }
        }
      }
    `);
    return data.publications.nodes;
  }

  async findProductByHandle(handle: string): Promise<{ id: string } | null> {
    const data = await this.graphql<{
      productByIdentifier: { id: string } | null;
    }>(
      `
      query ProductByHandle($handle: String!) {
        productByIdentifier(identifier: { handle: $handle }) {
          id
        }
      }
      `,
      { handle },
    );
    return data.productByIdentifier;
  }

  async upsertProduct(
    product: PlannedProduct,
    locationId: string,
  ): Promise<{ id: string; handle: string; variantsCount: number }> {
    const existing = await this.findProductByHandle(product.handle);

    const metafields: Array<{
      namespace: string;
      key: string;
      type: string;
      value: string;
    }> = [
      {
        namespace: 'custom',
        key: 'etsy_listing_ids',
        type: 'json',
        value: JSON.stringify(product.sourceListingIds),
      },
    ];

    if (product.siblingSwatches?.length) {
      metafields.push({
        namespace: 'custom',
        key: 'color_siblings',
        type: 'json',
        value: JSON.stringify(product.siblingSwatches),
      });
    }

    const input: Record<string, unknown> = {
      title: product.title,
      handle: product.handle,
      descriptionHtml: product.descriptionHtml,
      vendor: product.vendor,
      productType: product.productType,
      status: product.status,
      tags: product.tags,
      metafields,
      files: product.media.map((m) => ({
        originalSource: m.url,
        alt: m.alt,
        contentType: 'IMAGE',
      })),
      productOptions: product.options.map((o) => ({
        name: o.name,
        values: o.values.map((v) => ({ name: v })),
      })),
      variants: product.variants.map((v) => ({
        sku: v.sku,
        price: v.price,
        ...(v.compareAtPrice ? { compareAtPrice: v.compareAtPrice } : {}),
        optionValues: v.optionValues,
        inventoryItem: { tracked: true },
        inventoryQuantities: [
          {
            locationId,
            name: 'available',
            quantity: v.quantity,
          },
        ],
        ...(v.imageUrl
          ? {
              file: {
                originalSource: v.imageUrl,
                contentType: 'IMAGE',
              },
            }
          : {}),
      })),
    };

    const data = await this.graphql<{
      productSet: {
        product: {
          id: string;
          handle: string;
          variants: { nodes: Array<{ id: string }> };
        } | null;
        productSetOperation: { id: string; status: string } | null;
        userErrors: Array<{ field?: string[]; message: string; code?: string }>;
      };
    }>(
      `
      mutation UpsertProduct($input: ProductSetInput!, $identifier: ProductSetIdentifiers, $synchronous: Boolean!) {
        productSet(input: $input, identifier: $identifier, synchronous: $synchronous) {
          product {
            id
            handle
            variants(first: 100) {
              nodes {
                id
              }
            }
          }
          productSetOperation {
            id
            status
          }
          userErrors {
            field
            message
            code
          }
        }
      }
      `,
      {
        input,
        identifier: existing ? { id: existing.id } : null,
        synchronous: true,
      },
    );

    const { userErrors, product: saved, productSetOperation } = data.productSet;
    if (userErrors.length > 0) {
      throw new Error(
        `productSet failed for "${product.handle}": ${userErrors
          .map((e) => `${e.field?.join('.') ?? ''} ${e.message}`.trim())
          .join('; ')}`,
      );
    }

    if (saved) {
      return {
        id: saved.id,
        handle: saved.handle,
        variantsCount: saved.variants.nodes.length,
      };
    }

    if (productSetOperation) {
      const polled = await this.pollProductOperation(productSetOperation.id);
      return {
        id: polled.id,
        handle: polled.handle,
        variantsCount: product.variants.length,
      };
    }

    throw new Error(`productSet returned neither product nor operation for "${product.handle}"`);
  }

  private async pollProductOperation(
    operationId: string,
  ): Promise<{ id: string; handle: string }> {
    for (let i = 0; i < 30; i++) {
      await sleep(1000);
      const data = await this.graphql<{
        productOperation: {
          status: string;
          product: { id: string; handle: string } | null;
          userErrors: Array<{ message: string }>;
        } | null;
      }>(
        `
        query PollProductOp($id: ID!) {
          productOperation(id: $id) {
            status
            product {
              id
              handle
            }
            userErrors {
              message
            }
          }
        }
        `,
        { id: operationId },
      );

      const op = data.productOperation;
      if (!op) break;
      if (op.userErrors.length) {
        throw new Error(
          `Async productSet error: ${op.userErrors.map((e) => e.message).join('; ')}`,
        );
      }
      if (op.status === 'COMPLETE' && op.product) {
        return op.product;
      }
    }
    throw new Error(`Timed out waiting for productSetOperation ${operationId}`);
  }

  async publishResource(
    resourceId: string,
    publicationIds: string[],
  ): Promise<void> {
    if (!publicationIds.length) return;
    await this.graphql(
      `
      mutation PublishProduct($id: ID!, $input: [PublicationInput!]!) {
        publishablePublish(id: $id, input: $input) {
          userErrors {
            field
            message
          }
        }
      }
      `,
      {
        id: resourceId,
        input: publicationIds.map((publicationId) => ({ publicationId })),
      },
    );
  }

  async ensureCollectionAndAssign(
    col: PlannedCollection,
    productIds: string[],
    publicationIds: string[],
  ): Promise<string> {
    const existing = await this.graphql<{
      collectionByHandle: { id: string } | null;
    }>(
      `
      query CollectionByHandle($handle: String!) {
        collectionByHandle(handle: $handle) {
          id
        }
      }
      `,
      { handle: col.handle },
    );

    let collectionId = existing.collectionByHandle?.id;
    if (!collectionId) {
      const created = await this.graphql<{
        collectionCreate: {
          collection: { id: string } | null;
          userErrors: Array<{ message: string }>;
        };
      }>(
        `
        mutation CreateCollection($input: CollectionInput!) {
          collectionCreate(input: $input) {
            collection {
              id
            }
            userErrors {
              message
            }
          }
        }
        `,
        {
          input: {
            title: col.title,
            handle: col.handle,
          },
        },
      );
      if (created.collectionCreate.userErrors.length) {
        throw new Error(
          `collectionCreate failed for "${col.title}": ${created.collectionCreate.userErrors
            .map((e) => e.message)
            .join('; ')}`,
        );
      }
      collectionId = created.collectionCreate.collection?.id;
    }

    if (!collectionId) {
      throw new Error(`Could not resolve collection ID for "${col.title}"`);
    }

    if (productIds.length > 0) {
      await this.graphql(
        `
        mutation AddProductsToCollection($id: ID!, $productIds: [ID!]!) {
          collectionAddProductsV2(id: $id, productIds: $productIds) {
            userErrors {
              message
            }
          }
        }
        `,
        { id: collectionId, productIds },
      );
    }

    await this.publishResource(collectionId, publicationIds);
    return collectionId;
  }

  /**
   * Lists all Shopify variants with their SKU, available quantity, and inventoryItem ID.
   */
  async listVariantInventories(): Promise<
    Array<{
      variantId: string;
      sku: string;
      title: string;
      productHandle: string;
      productTitle: string;
      inventoryItemId: string;
      tracked: boolean;
      quantity: number;
    }>
  > {
    const results: Array<{
      variantId: string;
      sku: string;
      title: string;
      productHandle: string;
      productTitle: string;
      inventoryItemId: string;
      tracked: boolean;
      quantity: number;
    }> = [];

    let cursor: string | null = null;
    while (true) {
      const data: {
        productVariants: {
          pageInfo: { hasNextPage: boolean; endCursor: string | null };
          nodes: Array<{
            id: string;
            sku: string | null;
            title: string;
            inventoryQuantity: number | null;
            product: { handle: string; title: string };
            inventoryItem: { id: string; tracked: boolean };
          }>;
        };
      } = await this.graphql(
        `
        query ListVariantInventories($cursor: String) {
          productVariants(first: 100, after: $cursor) {
            pageInfo {
              hasNextPage
              endCursor
            }
            nodes {
              id
              sku
              title
              inventoryQuantity
              product {
                handle
                title
              }
              inventoryItem {
                id
                tracked
              }
            }
          }
        }
        `,
        { cursor },
      );

      for (const v of data.productVariants.nodes) {
        if (!v.sku) continue;
        results.push({
          variantId: v.id,
          sku: v.sku.trim(),
          title: v.title,
          productHandle: v.product.handle,
          productTitle: v.product.title,
          inventoryItemId: v.inventoryItem.id,
          tracked: v.inventoryItem.tracked,
          quantity: Math.max(0, v.inventoryQuantity ?? 0),
        });
      }

      if (!data.productVariants.pageInfo.hasNextPage) break;
      cursor = data.productVariants.pageInfo.endCursor;
    }

    return results;
  }

  /**
   * Sets exact available quantities for a batch of Shopify inventory items.
   */
  async setInventoryQuantities(
    locationId: string,
    updates: Array<{ inventoryItemId: string; quantity: number }>,
  ): Promise<void> {
    const batchSize = 50;
    for (let i = 0; i < updates.length; i += batchSize) {
      const chunk = updates.slice(i, i + batchSize);
      const data = await this.graphql<{
        inventorySetQuantities: {
          userErrors: Array<{ field?: string[]; message: string }>;
        };
      }>(
        `
        mutation SyncInventorySet($input: InventorySetQuantitiesInput!) {
          inventorySetQuantities(input: $input) {
            userErrors {
              field
              message
            }
          }
        }
        `,
        {
          input: {
            name: 'available',
            reason: 'correction',
            ignoreCompareQuantity: true,
            quantities: chunk.map((u) => ({
              inventoryItemId: u.inventoryItemId,
              locationId,
              quantity: Math.max(0, u.quantity),
            })),
          },
        },
      );

      const errs = data.inventorySetQuantities.userErrors ?? [];
      if (errs.length > 0) {
        throw new Error(
          `inventorySetQuantities failed: ${errs.map((e) => e.message).join('; ')}`,
        );
      }
    }
  }
}
