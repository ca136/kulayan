export interface EtsyMoney {
  amount: number;
  divisor: number;
  currency_code: string;
}

export interface EtsyShopInfo {
  shop_id: number;
  shop_name: string;
  title?: string;
  announcement?: string;
  currency_code?: string;
  url?: string;
  review_average?: number;
  review_count?: number;
}

export interface EtsyShopSection {
  shop_section_id: number;
  title: string;
  rank: number;
  active_listing_count: number;
}

export interface EtsyListingImage {
  listing_image_id: number;
  rank: number;
  url_fullxfull: string;
  url_570xN?: string;
  alt_text?: string | null;
  hex_code?: string | null;
  full_width?: number;
  full_height?: number;
}

export interface EtsyInventoryPropertyValue {
  property_id: number;
  property_name: string;
  scale_id?: number | null;
  scale_name?: string | null;
  value_ids: number[];
  values: string[];
}

export interface EtsyInventoryOffering {
  offering_id: number;
  quantity: number;
  is_enabled: boolean;
  is_deleted?: boolean;
  price: EtsyMoney;
}

export interface EtsyInventoryProduct {
  product_id: number;
  sku: string;
  is_deleted: boolean;
  offerings: EtsyInventoryOffering[];
  property_values: EtsyInventoryPropertyValue[];
}

export interface EtsyListingInventory {
  products: EtsyInventoryProduct[];
  price_on_property: number[];
  quantity_on_property: number[];
  sku_on_property: number[];
}

export interface EtsyListingFull {
  listing_id: number;
  title: string;
  description: string;
  state: string;
  quantity: number;
  url?: string;
  shop_section_id?: number | null;
  tags: string[];
  materials: string[];
  price: EtsyMoney;
  skus?: string[];
  item_weight?: number | null;
  item_weight_unit?: string | null;
  images: EtsyListingImage[];
  inventory: EtsyListingInventory;
  inventoryGranularity: 'variant-level' | 'listing-level';
}

export interface EtsyShopReview {
  listing_id: number;
  rating: number;
  review: string;
  created_timestamp: number;
  language?: string;
}

export interface EtsySnapshot {
  pulledAt: string;
  source: 'etsy-api-v3' | 'etsy-csv';
  shop: EtsyShopInfo;
  sections: EtsyShopSection[];
  listings: EtsyListingFull[];
  reviews: EtsyShopReview[];
}

export type GroupingStrategy = 'merge' | 'sibling-link' | 'separate';

export interface PlannedMedia {
  url: string;
  alt: string;
  colorTag?: string;
  hexCode?: string | null;
}

export interface PlannedOption {
  name: string;
  values: string[];
}

export interface PlannedVariant {
  sku: string;
  price: string;
  compareAtPrice?: string;
  quantity: number;
  optionValues: Array<{ optionName: string; name: string }>;
  imageUrl?: string;
  sourceListingId: number;
  sourceProductId?: number;
  inventoryEstimated?: boolean;
}

export interface SiblingSwatchRef {
  color: string;
  handle: string;
  hexCode?: string | null;
  imageUrl?: string;
}

export interface PlannedProduct {
  handle: string;
  title: string;
  descriptionHtml: string;
  vendor: string;
  productType: string;
  status: 'ACTIVE' | 'DRAFT';
  tags: string[];
  collections: string[];
  options: PlannedOption[];
  variants: PlannedVariant[];
  media: PlannedMedia[];
  sourceListingIds: number[];
  groupingStrategy: GroupingStrategy;
  detectedColor?: string;
  siblingSwatches?: SiblingSwatchRef[];
  warnings: string[];
}

export interface PlannedCollection {
  handle: string;
  title: string;
  sourceSectionId?: number;
  productHandles: string[];
}

export interface MigrationPlan {
  generatedAt: string;
  shopName: string;
  strategy: GroupingStrategy;
  summary: {
    sourceListings: number;
    plannedProducts: number;
    plannedVariants: number;
    plannedCollections: number;
    mergedColorFamilies: number;
    warningsCount: number;
  };
  collections: PlannedCollection[];
  products: PlannedProduct[];
  reviewsByListingId: Record<string, EtsyShopReview[]>;
}
