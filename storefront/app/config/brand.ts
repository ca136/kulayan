/**
 * Open-source storefront configuration.
 * Fork this template and customize BRAND_CONFIG to re-skin the entire storefront.
 */
export interface ReviewItem {
  id: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  productLabel?: string;
  verifiedSource?: string;
  dateLabel?: string;
}

export interface BundleTier {
  minItems: number;
  discountPercent: number;
  label: string;
  code?: string;
}

export const BRAND_CONFIG = {
  name: 'Kulayan',
  tagline:
    'Organic bamboo & cotton essentials and silky travel kimono robes, ethically crafted in small batches.',
  locationNote: 'Designed in San Francisco · Small-batch made in Manila',
  announcement:
    'Free U.S. shipping on orders over $75 · Organic bamboo essentials & silky travel kimonos',
  freeShippingThreshold: 75,
  currencySymbol: '$',
  ratingSummary: {
    score: '4.8',
    countLabel: '2,237+ verified Etsy reviews',
  },
  navLinks: [
    {label: 'Shop All', to: '/collections/all'},
    {label: 'Collections', to: '/collections'},
    {label: 'Bridal Sets', to: '/l/bridal-party'},
    {label: 'Build a Bundle', to: '/l/essentials-bundle'},
  ],
  bundleTiers: [
    {minItems: 3, discountPercent: 15, label: '3+ items · Save 15%'},
    {minItems: 5, discountPercent: 20, label: '5+ items · Save 20%'},
  ] satisfies BundleTier[],
  trustPillars: [
    {
      title: 'Organic Bamboo & Cotton',
      description: 'Breathable, butter-soft botanical jersey knitted without harsh dyes.',
    },
    {
      title: 'Small-Batch Craft',
      description: 'Thoughtfully cut and sewn in limited runs by our studio team in Manila.',
    },
    {
      title: 'Free Shipping $75+',
      description: 'Ships fast from California in plastic-free, recyclable packaging.',
    },
    {
      title: 'Fit Guarantee',
      description: 'Easy 30-day exchanges so every silhouette fits just right.',
    },
  ],
  sizeGuide: {
    note: 'Our bamboo-cotton jersey has gentle four-way stretch. Between sizes? Size up for a relaxed drape or stick true-to-size for a sleek fit.',
    rows: [
      {size: 'XS', us: '0–2', bust: '31–33"', waist: '24–26"', hip: '34–36"'},
      {size: 'S', us: '4–6', bust: '33–35"', waist: '26–28"', hip: '36–38"'},
      {size: 'M', us: '8–10', bust: '35–38"', waist: '28–31"', hip: '38–41"'},
      {size: 'L', us: '12–14', bust: '38–41"', waist: '31–34"', hip: '41–44"'},
      {size: 'XL', us: '16–18', bust: '41–45"', waist: '34–38"', hip: '44–48"'},
    ],
  },
  faqs: [
    {
      question: 'What are Kulayan garments made from?',
      answer:
        'Our everyday tops, convertible wraps, leggings, and undies are sewn from organic bamboo, certified organic cotton, and a touch of spandex for gentle stretch. Our Bohemian Kimono Robes are made from richly hued, machine-washable, wrinkle-free travel faux silk.',
    },
    {
      question: 'How fast do orders ship?',
      answer:
        'In-stock essentials ship from our California studio within 1–2 business days. Orders over $75 qualify for complimentary U.S. shipping.',
    },
    {
      question: 'How do I care for organic bamboo & cotton pieces?',
      answer:
        'Machine wash cold on a gentle cycle with mild detergent, and lay flat or hang dry to preserve softness and elasticity for years.',
    },
    {
      question: 'Can I order matching sets for a bridal party or group?',
      answer:
        'Yes! Visit our Bridal Party Sets page to mix sizes and colors with automatic group savings. Because our pieces are small-batch, we recommend ordering early while your preferred shades are in stock.',
    },
  ],
  featuredReviews: [
    {
      id: 'rev-1',
      author: 'Hannah M.',
      rating: 5,
      title: 'Softest organic cotton I have ever owned',
      body: 'Zero digging, breathable all day, and holds its shape wash after wash. I came back and ordered five more colors.',
      productLabel: 'Organic Cotton Boybrief',
      verifiedSource: 'Verified Etsy Buyer',
    },
    {
      id: 'rev-2',
      author: 'Claire T.',
      rating: 5,
      title: 'Our entire bridal party still wears these',
      body: 'Every bridesmaid actually re-wears their robe and lounge pieces instead of tossing them after the wedding morning. The drape is gorgeous in photos.',
      productLabel: 'Bridal Getting-Ready Set',
      verifiedSource: 'Verified Etsy Buyer',
    },
    {
      id: 'rev-3',
      author: 'Priya S.',
      rating: 5,
      title: 'Effortless travel & everyday staple',
      body: 'The bamboo fabric packs without wrinkling and feels cool on warm days. Packaging was thoughtful and shipping was super fast.',
      productLabel: 'Convertible Bamboo Wrap Top',
      verifiedSource: 'Verified Etsy Buyer',
    },
  ] satisfies ReviewItem[],
} as const;

/**
 * Maps common apparel color names to rich hex swatches for instant visual scanning.
 */
export const COLOR_SWATCH_MAP: Record<string, string> = {
  black: '#1c1917',
  'jet black': '#141414',
  white: '#fafaf9',
  'bridal white': '#fcfcfa',
  ivory: '#f6f1e5',
  cream: '#f3ecdc',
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
  slate: '#5e6b78',
  red: '#a62639',
  burgundy: '#6d1d2d',
  wine: '#691c2b',
  berry: '#8c2d52',
  blush: '#e6b8b8',
  'dusty rose': '#c78c93',
  rose: '#c87d87',
  pink: '#e59fb0',
  mauve: '#a87d8b',
  coral: '#df7366',
  peach: '#f0b296',
  mustard: '#c9972b',
  plum: '#5c2d4a',
  lavender: '#b7a6cf',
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

export function resolveSwatchHex(colorName: string, fallback?: string | null): string {
  if (fallback && fallback.startsWith('#')) return fallback;
  const normalized = colorName.trim().toLowerCase();
  return COLOR_SWATCH_MAP[normalized] ?? '#b7aea2';
}
