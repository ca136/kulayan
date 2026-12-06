import { decodeHtmlEntities, getEtsyApiKeyHeader } from '../env.js';
import { getValidEtsyAccessToken } from './oauth.js';
import type {
  EtsyListingFull,
  EtsyListingImage,
  EtsyListingInventory,
  EtsyShopInfo,
  EtsyShopReview,
  EtsyShopSection,
  EtsySnapshot,
} from '../types.js';

const ETSY_API_BASE = 'https://openapi.etsy.com/v3/application';

interface RawListing {
  listing_id: number;
  title: string;
  description: string;
  state: string;
  quantity: number;
  url?: string;
  shop_section_id?: number | null;
  tags?: string[];
  materials?: string[];
  price: { amount: number; divisor: number; currency_code: string };
  skus?: string[];
  item_weight?: number | null;
  item_weight_unit?: string | null;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class EtsyClient {
  private readonly apiKeyHeader: string;
  private accessToken: string | null = null;

  constructor(apiKeyHeader?: string) {
    this.apiKeyHeader = apiKeyHeader ?? getEtsyApiKeyHeader();
  }

  private async request<T>(
    apiPath: string,
    options?: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      body?: unknown;
      requireAuth?: boolean;
      attempt?: number;
    },
  ): Promise<T> {
    const attempt = options?.attempt ?? 1;
    const method = options?.method ?? 'GET';
    if (!this.accessToken) {
      this.accessToken = await getValidEtsyAccessToken();
    }

    const headers: Record<string, string> = {
      'x-api-key': this.apiKeyHeader,
      Accept: 'application/json',
    };

    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (this.accessToken) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    } else if (options?.requireAuth) {
      throw new Error(
        'Etsy OAuth token required for this endpoint. Run `pnpm migrate auth etsy` first.',
      );
    }

    const res = await fetch(`${ETSY_API_BASE}${apiPath}`, {
      method,
      headers,
      ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

    if (res.status === 429 && attempt <= 5) {
      const retryAfter = Number(res.headers.get('retry-after') || '0');
      const delayMs = Math.max(retryAfter * 1000, 500 * 2 ** (attempt - 1));
      await sleep(delayMs);
      return this.request<T>(apiPath, { ...options, attempt: attempt + 1 });
    }

    if (res.status === 401 && attempt === 1) {
      // Force refresh check once
      this.accessToken = await getValidEtsyAccessToken();
      if (this.accessToken) {
        return this.request<T>(apiPath, { ...options, attempt: 2 });
      }
    }

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Etsy API ${res.status} on ${method} ${apiPath}: ${body}`);
    }

    return (await res.json()) as T;
  }

  async findShopByName(shopName: string): Promise<EtsyShopInfo> {
    const data = await this.request<{ results: EtsyShopInfo[] }>(
      `/shops?shop_name=${encodeURIComponent(shopName)}`,
    );
    const exact = data.results.find(
      (s) => s.shop_name.toLowerCase() === shopName.toLowerCase(),
    );
    const shop = exact ?? data.results[0];
    if (!shop) {
      throw new Error(`Could not find Etsy shop named "${shopName}"`);
    }
    return shop;
  }

  async getShop(shopId: number): Promise<EtsyShopInfo> {
    return this.request<EtsyShopInfo>(`/shops/${shopId}`);
  }

  async getShopSections(shopId: number): Promise<EtsyShopSection[]> {
    const data = await this.request<{ results: EtsyShopSection[] }>(
      `/shops/${shopId}/sections`,
    );
    return (data.results ?? []).map((sec) => ({
      ...sec,
      title: decodeHtmlEntities(sec.title),
    }));
  }

  async getListingsByShop(
    shopId: number,
    state: 'active' | 'draft' | 'inactive' = 'active',
  ): Promise<RawListing[]> {
    const all: RawListing[] = [];
    let offset = 0;
    const limit = 100;

    while (true) {
      const endpoint =
        state === 'active'
          ? `/shops/${shopId}/listings/active?limit=${limit}&offset=${offset}`
          : `/shops/${shopId}/listings?state=${state}&limit=${limit}&offset=${offset}`;
      const data = await this.request<{ count: number; results: RawListing[] }>(
        endpoint,
      );
      const batch = data.results ?? [];
      all.push(...batch);
      if (batch.length < limit || all.length >= data.count) break;
      offset += limit;
    }

    return all;
  }

  async getListing(listingId: number): Promise<RawListing> {
    return this.request<RawListing>(`/listings/${listingId}`);
  }

  async getListingInventory(listingId: number): Promise<EtsyListingInventory> {
    const inv = await this.request<EtsyListingInventory>(
      `/listings/${listingId}/inventory`,
    );
    return {
      ...inv,
      products: (inv.products ?? []).map((p) => ({
        ...p,
        property_values: (p.property_values ?? []).map((pv) => ({
          ...pv,
          property_name: decodeHtmlEntities(pv.property_name),
          values: (pv.values ?? []).map(decodeHtmlEntities),
        })),
      })),
    };
  }

  /**
   * Updates variant quantities on an Etsy listing (requires `listings_w` scope).
   * Preserves Etsy's property_values, prices, and readiness_state_id fields.
   */
  async updateListingInventory(
    listingId: number,
    inventory: EtsyListingInventory,
    quantityByProductId: Map<number, number>,
  ): Promise<EtsyListingInventory> {
    const rawInv = inventory as EtsyListingInventory & {
      readiness_state_on_property?: number[];
    };

    const products = (inventory.products ?? [])
      .filter((p) => !p.is_deleted)
      .map((p) => {
        const overrideQty = quantityByProductId.get(p.product_id);
        const offerings = (p.offerings ?? [])
          .filter((o) => !o.is_deleted)
          .map((o) => {
            const rawOffering = o as typeof o & { readiness_state_id?: number };
            const nextQty =
              overrideQty !== undefined ? Math.max(0, overrideQty) : o.quantity;
            const nextEnabled =
              overrideQty !== undefined ? nextQty > 0 : o.is_enabled;
            const priceNumber = Number(
              (o.price.amount / (o.price.divisor || 100)).toFixed(2),
            );
            return {
              price: priceNumber,
              quantity: nextQty,
              is_enabled: nextEnabled,
              ...(rawOffering.readiness_state_id !== undefined
                ? { readiness_state_id: rawOffering.readiness_state_id }
                : {}),
            };
          });

        return {
          sku: p.sku ?? '',
          property_values: (p.property_values ?? []).map((pv) => ({
            property_id: pv.property_id,
            value_ids: pv.value_ids,
            ...(pv.scale_id != null ? { scale_id: pv.scale_id } : {}),
            values: pv.values,
          })),
          offerings,
        };
      });

    const payload = {
      products,
      price_on_property: inventory.price_on_property ?? [],
      quantity_on_property: inventory.quantity_on_property ?? [],
      sku_on_property: inventory.sku_on_property ?? [],
      ...(rawInv.readiness_state_on_property !== undefined
        ? { readiness_state_on_property: rawInv.readiness_state_on_property }
        : {}),
    };

    return this.request<EtsyListingInventory>(
      `/listings/${listingId}/inventory`,
      {
        method: 'PUT',
        body: payload,
        requireAuth: true,
      },
    );
  }

  /**
   * Deactivates an Etsy listing when total available stock reaches 0
   * (Etsy forbids setting all offerings to quantity 0 on an active listing).
   */
  async updateListingState(
    shopId: number,
    listingId: number,
    state: 'active' | 'inactive',
  ): Promise<RawListing> {
    return this.request<RawListing>(
      `/shops/${shopId}/listings/${listingId}`,
      {
        method: 'PATCH',
        body: { state },
        requireAuth: true,
      },
    );
  }

  async getListingImages(listingId: number): Promise<EtsyListingImage[]> {
    const data = await this.request<{ results: EtsyListingImage[] }>(
      `/listings/${listingId}/images`,
    );
    return (data.results ?? []).sort((a, b) => a.rank - b.rank);
  }

  async getReviewsByShop(
    shopId: number,
    maxReviews = 300,
  ): Promise<EtsyShopReview[]> {
    const all: EtsyShopReview[] = [];
    let offset = 0;
    const limit = 100;

    while (all.length < maxReviews) {
      let data: { count: number; results: EtsyShopReview[] };
      try {
        data = await this.request<{
          count: number;
          results: EtsyShopReview[];
        }>(`/shops/${shopId}/reviews?limit=${limit}&offset=${offset}`);
      } catch (err) {
        // Etsy caps anonymous/non-feedback_r review pagination at offset < 100; keep what we already fetched
        if (all.length > 0) break;
        throw err;
      }
      const batch = data.results ?? [];
      for (const r of batch) {
        all.push({
          ...r,
          review: decodeHtmlEntities(r.review ?? ''),
        });
      }
      if (batch.length < limit || all.length >= data.count) break;
      offset += limit;
    }

    return all.slice(0, maxReviews);
  }

  async pullFullSnapshot(options: {
    shopName?: string;
    shopId?: number;
    state?: 'active' | 'draft' | 'inactive';
    includeReviews?: boolean;
    onProgress?: (msg: string) => void;
  }): Promise<EtsySnapshot> {
    const log = options.onProgress ?? (() => {});

    const shop = options.shopId
      ? await this.getShop(options.shopId)
      : await this.findShopByName(options.shopName ?? '');
    log(`Found shop: ${shop.shop_name} (ID: ${shop.shop_id})`);

    const [sections, rawListings] = await Promise.all([
      this.getShopSections(shop.shop_id),
      this.getListingsByShop(shop.shop_id, options.state ?? 'active'),
    ]);
    log(
      `Fetched ${rawListings.length} ${options.state ?? 'active'} listings and ${sections.length} shop sections.`,
    );

    const listings: EtsyListingFull[] = [];
    // Sequential / low-concurrency fetch to respect Etsy QPS limits cleanly
    const concurrency = 3;
    for (let i = 0; i < rawListings.length; i += concurrency) {
      const chunk = rawListings.slice(i, i + concurrency);
      const hydrated = await Promise.all(
        chunk.map(async (raw) => {
          const [inventory, images] = await Promise.all([
            this.getListingInventory(raw.listing_id),
            this.getListingImages(raw.listing_id),
          ]);
          return {
            listing_id: raw.listing_id,
            title: decodeHtmlEntities(raw.title),
            description: decodeHtmlEntities(raw.description),
            state: raw.state,
            quantity: raw.quantity,
            url: raw.url,
            shop_section_id: raw.shop_section_id,
            tags: (raw.tags ?? []).map(decodeHtmlEntities),
            materials: (raw.materials ?? []).map(decodeHtmlEntities),
            price: raw.price,
            skus: raw.skus,
            item_weight: raw.item_weight,
            item_weight_unit: raw.item_weight_unit,
            images,
            inventory,
            inventoryGranularity: 'variant-level' as const,
          };
        }),
      );
      listings.push(...hydrated);
      log(
        `Hydrated inventory & images: ${Math.min(i + chunk.length, rawListings.length)}/${rawListings.length}`,
      );
      if (i + concurrency < rawListings.length) {
        await sleep(150);
      }
    }

    let reviews: EtsyShopReview[] = [];
    if (options.includeReviews !== false) {
      try {
        reviews = await this.getReviewsByShop(shop.shop_id);
        log(`Fetched ${reviews.length} shop reviews.`);
      } catch (err) {
        log(
          `Warning: could not fetch reviews (${err instanceof Error ? err.message : String(err)})`,
        );
      }
    }

    return {
      pulledAt: new Date().toISOString(),
      source: 'etsy-api-v3',
      shop,
      sections,
      listings,
      reviews,
    };
  }
}
