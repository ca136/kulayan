import type {
  EtsyListingFull,
  EtsyMoney,
  EtsySnapshot,
  GroupingStrategy,
  MigrationPlan,
  PlannedCollection,
  PlannedMedia,
  PlannedOption,
  PlannedProduct,
  PlannedVariant,
  SiblingSwatchRef,
} from '../types.js';

/**
 * Multi-word color names checked before single-word colors so
 * "Forest Green" matches as a single color rather than "Green".
 */
const MULTI_WORD_COLORS = [
  'dusty rose',
  'dusty pink',
  'dusty blue',
  'baby blue',
  'sky blue',
  'navy blue',
  'royal blue',
  'powder blue',
  'slate blue',
  'steel blue',
  'forest green',
  'sage green',
  'olive green',
  'emerald green',
  'hunter green',
  'mint green',
  'moss green',
  'pine green',
  'seafoam green',
  'heather gray',
  'heather grey',
  'charcoal gray',
  'charcoal grey',
  'light gray',
  'light grey',
  'dark gray',
  'dark grey',
  'warm gray',
  'warm grey',
  'soft pink',
  'blush pink',
  'hot pink',
  'rose pink',
  'burnt orange',
  'burnt sienna',
  'deep red',
  'wine red',
  'bridal white',
  'off white',
  'off-white',
  'ivory white',
  'natural white',
  'jet black',
  'true black',
  'soft black',
  'deep purple',
  'light purple',
  'mustard yellow',
  'golden yellow',
  'chocolate brown',
  'espresso brown',
  'dark brown',
  'light brown',
  'warm beige',
  'rose gold',
  'tie dye',
  'tie-dye',
  'polka dot',
];

const SINGLE_WORD_COLORS = [
  'black',
  'white',
  'ivory',
  'cream',
  'ecru',
  'beige',
  'oatmeal',
  'sand',
  'taupe',
  'tan',
  'khaki',
  'camel',
  'nude',
  'champagne',
  'mocha',
  'espresso',
  'brown',
  'chocolate',
  'cocoa',
  'caramel',
  'rust',
  'terracotta',
  'cinnamon',
  'copper',
  'bronze',
  'gray',
  'grey',
  'charcoal',
  'slate',
  'silver',
  'pewter',
  'ash',
  'red',
  'crimson',
  'scarlet',
  'burgundy',
  'maroon',
  'wine',
  'merlot',
  'berry',
  'oxblood',
  'coral',
  'salmon',
  'peach',
  'apricot',
  'orange',
  'tangerine',
  'amber',
  'ochre',
  'mustard',
  'yellow',
  'gold',
  'lemon',
  'sunflower',
  'butter',
  'pink',
  'blush',
  'rose',
  'mauve',
  'magenta',
  'fuchsia',
  'plum',
  'eggplant',
  'aubergine',
  'purple',
  'violet',
  'lavender',
  'lilac',
  'periwinkle',
  'indigo',
  'navy',
  'blue',
  'cobalt',
  'denim',
  'cerulean',
  'teal',
  'turquoise',
  'aqua',
  'cyan',
  'mint',
  'seafoam',
  'sage',
  'olive',
  'moss',
  'emerald',
  'jade',
  'forest',
  'pine',
  'green',
  'lime',
  'chartreuse',
  'floral',
  'striped',
  'stripe',
];

const ALL_COLORS = [...MULTI_WORD_COLORS, ...SINGLE_WORD_COLORS];

const COLOR_HEX_HINTS: Record<string, string> = {
  black: '#1c1917',
  'jet black': '#141414',
  white: '#fafafa',
  'bridal white': '#fcfcfa',
  ivory: '#f7f3e8',
  cream: '#f5efe0',
  oatmeal: '#dfd6c7',
  beige: '#d8c9b4',
  sand: '#d4c3aa',
  nude: '#d9b9a0',
  champagne: '#eadbc8',
  taupe: '#9b8d80',
  brown: '#6b4c3b',
  espresso: '#3d281f',
  terracotta: '#b85c42',
  rust: '#a34a2c',
  gray: '#8c8c8c',
  grey: '#8c8c8c',
  charcoal: '#3b3d40',
  'heather gray': '#9ea2a6',
  'heather grey': '#9ea2a6',
  slate: '#5e6b78',
  red: '#a62639',
  burgundy: '#6d1d2d',
  wine: '#691c2b',
  maroon: '#641b25',
  berry: '#8c2d52',
  blush: '#e6b8b8',
  'dusty rose': '#c78c93',
  rose: '#c87d87',
  pink: '#e59fb0',
  mauve: '#a87d8b',
  coral: '#df7366',
  peach: '#f0b296',
  mustard: '#c9972b',
  yellow: '#e3bf42',
  plum: '#5c2d4a',
  purple: '#6b4984',
  lavender: '#b7a6cf',
  lilac: '#c8b4d8',
  navy: '#1f2d47',
  blue: '#3d638a',
  'dusty blue': '#758fa8',
  teal: '#2a6f75',
  sage: '#8c9e86',
  'sage green': '#8c9e86',
  olive: '#687344',
  forest: '#2b4a36',
  'forest green': '#2b4a36',
  emerald: '#1e6b4f',
  mint: '#a7d3be',
  green: '#456b4d',
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 120);
}

export function formatMoney(money: EtsyMoney): string {
  const divisor = money.divisor || 100;
  return (money.amount / divisor).toFixed(2);
}

export function titleCase(str: string): string {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Converts Etsy plain-text descriptions (paragraphs & bullet lines) into clean semantic HTML.
 */
export function descriptionToHtml(raw: string): string {
  if (!raw?.trim()) return '';
  const blocks = raw
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n{2,}/);

  const htmlParts: string[] = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;

    const bulletLines = lines.filter((l) => /^([-•*▪‣]|\d+\.)\s+/.test(l));
    if (bulletLines.length === lines.length && lines.length >= 2) {
      const items = lines
        .map((l) => l.replace(/^([-•*▪‣]|\d+\.)\s+/, ''))
        .map((l) => `<li>${escapeHtml(l)}</li>`)
        .join('');
      htmlParts.push(`<ul>${items}</ul>`);
    } else {
      htmlParts.push(`<p>${lines.map(escapeHtml).join('<br />')}</p>`);
    }
  }
  return htmlParts.join('\n');
}

/**
 * Extracts a clean display title from Etsy's often keyword-stuffed titles.
 * e.g., "Organic Cotton Boybrief in Sage | Eco Friendly Bamboo Underwear, Sustainable"
 * -> primary segment "Organic Cotton Boybrief in Sage"
 */
export function extractPrimaryTitleSegment(rawTitle: string): string {
  const cleaned = rawTitle.trim().replace(/\s+/g, ' ');
  // If seller uses "|" or " / " to separate primary title from SEO keywords, keep the first substantial clause
  const pipeParts = cleaned
    .split(/\s+\|\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (pipeParts.length > 1 && pipeParts[0].length >= 12) {
    return pipeParts[0];
  }
  return cleaned;
}

export interface ColorExtraction {
  baseTitle: string;
  baseKey: string;
  color: string | null;
}

/**
 * Attempts to detect when an Etsy listing title specifies a single color variant
 * (e.g., "Organic Cotton Boybrief in Sage Green", "Bamboo Thong - Black", "Sage Organic Boybrief").
 */
export function extractColorFromTitle(rawTitle: string): ColorExtraction {
  const primary = extractPrimaryTitleSegment(rawTitle);
  const lower = primary.toLowerCase();

  // Pattern 0: Parenthetical trailing color, e.g., "Organic Bamboo Robe (Dusty Rose)"
  for (const color of ALL_COLORS) {
    const colorPattern = escapeRegExp(color);
    const parenRegex = new RegExp(`\\s*\\((${colorPattern})\\)\\s*$`, 'i');
    const match = primary.match(parenRegex);
    if (match) {
      const baseTitle = primary
        .slice(0, match.index)
        .replace(/[\s\-–—,|/:]+$/g, '')
        .trim();
      if (baseTitle.length >= 5) {
        return {
          baseTitle,
          baseKey: normalizeBaseKey(baseTitle),
          color: titleCase(match[1]),
        };
      }
    }
  }

  // Pattern 1: "... in <Color>", "... - <Color>", "... / <Color>", or "..., <Color>"
  for (const color of ALL_COLORS) {
    const colorPattern = escapeRegExp(color);
    const trailingRegex = new RegExp(
      `(?:\\s+(?:in|color)\\s+|\\s*[-–—,/|:]\\s*)(${colorPattern})(?:\\s*\\([^)]*\\))?$`,
      'i',
    );
    const match = primary.match(trailingRegex);
    if (match) {
      const baseTitle = primary
        .slice(0, match.index)
        .replace(/[\s\-–—,|/:]+$/g, '')
        .trim();
      if (baseTitle.length >= 5) {
        return {
          baseTitle,
          baseKey: normalizeBaseKey(baseTitle),
          color: titleCase(match[1]),
        };
      }
    }
  }

  // Pattern 2: Leading color "<Color> Organic Cotton Boybrief"
  for (const color of ALL_COLORS) {
    const colorPattern = escapeRegExp(color);
    const leadingRegex = new RegExp(`^(${colorPattern})\\s+(.+)$`, 'i');
    const match = primary.match(leadingRegex);
    if (match) {
      const rest = match[2].trim();
      if (rest.length >= 8) {
        return {
          baseTitle: rest,
          baseKey: normalizeBaseKey(rest),
          color: titleCase(match[1]),
        };
      }
    }
  }

  // Pattern 3: Embedded color word surrounded by spaces/punctuation (only if clearly distinct)
  for (const color of ALL_COLORS) {
    const colorPattern = escapeRegExp(color);
    const embeddedRegex = new RegExp(
      `(^|[\\s\\-–—,/|(])(${colorPattern})($|[\\s\\-–—,/|)])`,
      'i',
    );
    if (embeddedRegex.test(lower)) {
      const stripped = primary
        .replace(embeddedRegex, '$1 $3')
        .replace(/\s{2,}/g, ' ')
        .replace(/^[\s\-–—,/|]+|[\s\-–—,/|]+$/g, '')
        .replace(/\(\s*\)/g, '')
        .trim();
      if (stripped.length >= 8 && stripped.toLowerCase() !== lower) {
        return {
          baseTitle: stripped,
          baseKey: normalizeBaseKey(stripped),
          color: titleCase(color),
        };
      }
    }
  }

  return {
    baseTitle: primary,
    baseKey: normalizeBaseKey(primary),
    color: null,
  };
}

function normalizeBaseKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|a|an|in|with|for|and|of)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getHexForColor(
  colorName?: string | null,
  imageHex?: string | null,
): string | null {
  if (colorName) {
    const hint = COLOR_HEX_HINTS[colorName.toLowerCase().trim()];
    if (hint) return hint;
  }
  if (imageHex) {
    return imageHex.startsWith('#') ? imageHex : `#${imageHex}`;
  }
  return null;
}

function normalizeOptionName(rawName: string): string {
  const n = rawName.trim();
  if (/^primary color$/i.test(n) || /^colour$/i.test(n)) return 'Color';
  if (/^size\b/i.test(n)) return 'Size';
  return n || 'Option';
}

function extractVariantsFromListing(
  listing: EtsyListingFull,
  injectedColor?: string,
): {
  options: PlannedOption[];
  variants: PlannedVariant[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const primaryImageUrl = listing.images[0]?.url_fullxfull;
  const activeProducts = listing.inventory.products.filter(
    (p) => !p.is_deleted,
  );

  const optionValueOrder = new Map<string, string[]>();
  const ensureOptionValue = (optName: string, value: string) => {
    let list = optionValueOrder.get(optName);
    if (!list) {
      list = [];
      optionValueOrder.set(optName, list);
    }
    if (!list.includes(value)) list.push(value);
  };

  if (injectedColor) {
    ensureOptionValue('Color', injectedColor);
  }

  const variants: PlannedVariant[] = [];
  for (const prod of activeProducts) {
    // Only include enabled, non-deleted offerings so hidden Etsy variations don't go live
    const offering = prod.offerings.find((o) => o.is_enabled && !o.is_deleted);
    if (!offering) continue;

    const optionValues: Array<{ optionName: string; name: string }> = [];
    if (injectedColor) {
      optionValues.push({ optionName: 'Color', name: injectedColor });
    }

    for (const pv of prod.property_values) {
      const optName = normalizeOptionName(pv.property_name);
      if (injectedColor && optName.toLowerCase() === 'color') {
        // Listing already had its own Color property — skip duplicating it
        continue;
      }
      const val = pv.values.join(' / ').trim() || 'Default';
      ensureOptionValue(optName, val);
      optionValues.push({ optionName: optName, name: val });
    }

    if (optionValues.length === 0) {
      ensureOptionValue('Title', 'Default Title');
      optionValues.push({ optionName: 'Title', name: 'Default Title' });
    }

    variants.push({
      sku: prod.sku || `ETSY-${listing.listing_id}-${prod.product_id}`,
      price: formatMoney(offering.price),
      quantity: Math.max(0, offering.quantity),
      optionValues,
      imageUrl: primaryImageUrl,
      sourceListingId: listing.listing_id,
      sourceProductId: prod.product_id,
      inventoryEstimated: listing.inventoryGranularity === 'listing-level',
    });
  }

  if (variants.length === 0) {
    ensureOptionValue('Title', 'Default Title');
    variants.push({
      sku: listing.skus?.[0] || `ETSY-${listing.listing_id}`,
      price: formatMoney(listing.price),
      quantity: Math.max(0, listing.quantity),
      optionValues: [{ optionName: 'Title', name: 'Default Title' }],
      imageUrl: primaryImageUrl,
      sourceListingId: listing.listing_id,
      inventoryEstimated: listing.inventoryGranularity === 'listing-level',
    });
  }

  if (listing.inventoryGranularity === 'listing-level') {
    warnings.push(
      `Listing ${listing.listing_id} came from CSV export; verify exact per-variant stock before launching.`,
    );
  }

  const options: PlannedOption[] = Array.from(optionValueOrder.entries()).map(
    ([name, values]) => ({ name, values }),
  );

  return { options, variants, warnings };
}

function listingHasColorOption(listing: EtsyListingFull): boolean {
  return listing.inventory.products.some((p) =>
    p.property_values.some((pv) =>
      /^(primary\s+)?colou?r$/i.test(pv.property_name.trim()),
    ),
  );
}

function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function buildMigrationPlan(
  snapshot: EtsySnapshot,
  options?: {
    strategy?: GroupingStrategy;
    status?: 'ACTIVE' | 'DRAFT';
    vendor?: string;
  },
): MigrationPlan {
  const strategy: GroupingStrategy = options?.strategy ?? 'merge';
  const status = options?.status ?? 'ACTIVE';
  const vendor = options?.vendor ?? snapshot.shop.shop_name;

  const sectionById = new Map<number, string>();
  for (const sec of snapshot.sections) {
    sectionById.set(sec.shop_section_id, sec.title);
  }

  // Group listings by (sectionId + normalized baseKey) when a color was detected
  interface AnnotatedListing {
    listing: EtsyListingFull;
    extraction: ColorExtraction;
    sectionTitle: string | null;
  }

  const annotated: AnnotatedListing[] = snapshot.listings.map((listing) => ({
    listing,
    extraction: extractColorFromTitle(listing.title),
    sectionTitle:
      listing.shop_section_id != null
        ? (sectionById.get(listing.shop_section_id) ?? null)
        : null,
  }));

  const familyBuckets = new Map<string, AnnotatedListing[]>();
  const singles: AnnotatedListing[] = [];

  for (const item of annotated) {
    const canGroup =
      strategy !== 'separate' &&
      item.extraction.color !== null &&
      !listingHasColorOption(item.listing);

    if (!canGroup) {
      singles.push(item);
      continue;
    }

    const bucketKey = `${item.listing.shop_section_id ?? 'none'}::${item.extraction.baseKey}`;
    const existing = familyBuckets.get(bucketKey) ?? [];
    existing.push(item);
    familyBuckets.set(bucketKey, existing);
  }

  const products: PlannedProduct[] = [];
  const usedHandles = new Set<string>();
  let mergedColorFamilies = 0;

  const uniqueHandle = (raw: string): string => {
    const base = slugify(raw) || 'product';
    if (!usedHandles.has(base)) {
      usedHandles.add(base);
      return base;
    }
    let counter = 2;
    while (usedHandles.has(`${base}-${counter}`)) counter++;
    const h = `${base}-${counter}`;
    usedHandles.add(h);
    return h;
  };

  const buildSingleProduct = (
    item: AnnotatedListing,
    productStrategy: GroupingStrategy,
    siblings?: SiblingSwatchRef[],
  ): PlannedProduct => {
    const { listing, extraction, sectionTitle } = item;
    const { options: opts, variants, warnings } = extractVariantsFromListing(listing);
    const title = extractPrimaryTitleSegment(listing.title);
    const media: PlannedMedia[] = listing.images.map((img, i) => ({
      url: img.url_fullxfull,
      alt: img.alt_text?.trim() || `${title} - Photo ${i + 1}`,
      colorTag: extraction.color ?? undefined,
      hexCode: getHexForColor(extraction.color, img.hex_code),
    }));

    return {
      handle: uniqueHandle(title),
      title,
      descriptionHtml: descriptionToHtml(listing.description),
      vendor,
      productType: sectionTitle ?? 'Apparel',
      status,
      tags: dedupeStrings([
        ...listing.tags,
        ...listing.materials,
        ...(extraction.color ? [`color:${extraction.color}`] : []),
      ]),
      collections: sectionTitle ? [sectionTitle] : [],
      options: opts,
      variants,
      media,
      sourceListingIds: [listing.listing_id],
      groupingStrategy: productStrategy,
      detectedColor: extraction.color ?? undefined,
      siblingSwatches: siblings,
      warnings,
    };
  };

  // Process multi-listing color families
  for (const [, members] of familyBuckets.entries()) {
    if (members.length === 1) {
      singles.push(members[0]);
      continue;
    }

    // Verify all colors in this bucket are distinct; if duplicates exist, disambiguate or fall back to sibling-link
    const colorCounts = new Map<string, number>();
    for (const m of members) {
      const c = (m.extraction.color ?? 'Default').toLowerCase();
      colorCounts.set(c, (colorCounts.get(c) ?? 0) + 1);
    }
    const hasDuplicateColors = Array.from(colorCounts.values()).some((n) => n > 1);

    // Check option count compatibility for merge (Shopify max 3 options)
    const maxExistingOptions = Math.max(
      ...members.map((m) => {
        const firstProd = m.listing.inventory.products.find((p) => !p.is_deleted);
        return firstProd?.property_values.length ?? 0;
      }),
    );

    const canMerge =
      strategy === 'merge' && !hasDuplicateColors && maxExistingOptions <= 2;

    if (canMerge) {
      mergedColorFamilies++;
      const lead = members[0];
      const baseTitle = lead.extraction.baseTitle;
      const sectionTitle = lead.sectionTitle;

      const optionMap = new Map<string, string[]>();
      const allVariants: PlannedVariant[] = [];
      const allMedia: PlannedMedia[] = [];
      const seenMediaUrls = new Set<string>();
      const allTags: string[] = [];
      const allWarnings: string[] = [];

      for (const m of members) {
        const color = m.extraction.color ?? 'Default';
        const extracted = extractVariantsFromListing(m.listing, color);
        for (const opt of extracted.options) {
          const vals = optionMap.get(opt.name) ?? [];
          for (const v of opt.values) {
            if (!vals.includes(v)) vals.push(v);
          }
          optionMap.set(opt.name, vals);
        }
        allVariants.push(...extracted.variants);
        allWarnings.push(...extracted.warnings);
        allTags.push(...m.listing.tags, ...m.listing.materials, `color:${color}`);

        for (let i = 0; i < m.listing.images.length; i++) {
          const img = m.listing.images[i];
          if (seenMediaUrls.has(img.url_fullxfull)) continue;
          seenMediaUrls.add(img.url_fullxfull);
          allMedia.push({
            url: img.url_fullxfull,
            alt: img.alt_text?.trim() || `${baseTitle} in ${color} - Photo ${i + 1}`,
            colorTag: color,
            hexCode: getHexForColor(color, img.hex_code),
          });
        }
      }

      // Normalize variant optionValues so every variant specifies all product options
      const plannedOptions: PlannedOption[] = Array.from(optionMap.entries()).map(
        ([name, values]) => ({ name, values }),
      );

      for (const variant of allVariants) {
        for (const opt of plannedOptions) {
          if (!variant.optionValues.some((ov) => ov.optionName === opt.name)) {
            variant.optionValues.push({
              optionName: opt.name,
              name: opt.values[0] ?? 'Default',
            });
          }
        }
        // Keep optionValues in same order as plannedOptions
        variant.optionValues.sort(
          (a, b) =>
            plannedOptions.findIndex((o) => o.name === a.optionName) -
            plannedOptions.findIndex((o) => o.name === b.optionName),
        );
      }

      products.push({
        handle: uniqueHandle(baseTitle),
        title: baseTitle,
        descriptionHtml: descriptionToHtml(lead.listing.description),
        vendor,
        productType: sectionTitle ?? 'Apparel',
        status,
        tags: dedupeStrings(allTags),
        collections: sectionTitle ? [sectionTitle] : [],
        options: plannedOptions,
        variants: allVariants,
        media: allMedia,
        sourceListingIds: members.map((m) => m.listing.listing_id),
        groupingStrategy: 'merge',
        warnings: allWarnings,
      });
    } else {
      // sibling-link strategy (or fallback when merging isn't safe)
      mergedColorFamilies++;
      const prebuilt = members.map((m) => {
        const title = extractPrimaryTitleSegment(m.listing.title);
        return {
          member: m,
          handle: uniqueHandle(title),
          color: m.extraction.color ?? 'Default',
        };
      });

      const siblingRefs: SiblingSwatchRef[] = prebuilt.map((p) => ({
        color: p.color,
        handle: p.handle,
        hexCode: getHexForColor(p.color, p.member.listing.images[0]?.hex_code),
        imageUrl: p.member.listing.images[0]?.url_fullxfull,
      }));

      for (const p of prebuilt) {
        const prod = buildSingleProduct(p.member, 'sibling-link', siblingRefs);
        prod.handle = p.handle;
        if (strategy === 'merge') {
          prod.warnings.push(
            `Fell back from merge to sibling-link (${hasDuplicateColors ? 'duplicate color names detected' : 'exceeded 3 Shopify options'}).`,
          );
        }
        products.push(prod);
      }
    }
  }

  for (const single of singles) {
    products.push(buildSingleProduct(single, 'separate'));
  }

  // Build collections from Etsy sections
  const collectionMap = new Map<string, PlannedCollection>();
  for (const sec of snapshot.sections) {
    collectionMap.set(sec.title, {
      handle: slugify(sec.title),
      title: sec.title,
      sourceSectionId: sec.shop_section_id,
      productHandles: [],
    });
  }

  for (const product of products) {
    for (const colTitle of product.collections) {
      let col = collectionMap.get(colTitle);
      if (!col) {
        col = {
          handle: slugify(colTitle),
          title: colTitle,
          productHandles: [],
        };
        collectionMap.set(colTitle, col);
      }
      col.productHandles.push(product.handle);
    }
  }

  const collections = Array.from(collectionMap.values()).filter(
    (c) => c.productHandles.length > 0,
  );

  // Index reviews by listing_id for storefront display
  const reviewsByListingId: Record<string, EtsySnapshot['reviews']> = {};
  for (const r of snapshot.reviews) {
    const key = String(r.listing_id);
    if (!reviewsByListingId[key]) reviewsByListingId[key] = [];
    reviewsByListingId[key].push(r);
  }

  const totalVariants = products.reduce((sum, p) => sum + p.variants.length, 0);
  const warningsCount = products.reduce((sum, p) => sum + p.warnings.length, 0);

  return {
    generatedAt: new Date().toISOString(),
    shopName: snapshot.shop.shop_name,
    strategy,
    summary: {
      sourceListings: snapshot.listings.length,
      plannedProducts: products.length,
      plannedVariants: totalVariants,
      plannedCollections: collections.length,
      mergedColorFamilies,
      warningsCount,
    },
    collections,
    products,
    reviewsByListingId,
  };
}
