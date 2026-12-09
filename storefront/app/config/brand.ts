/**
 * Open-source storefront configuration.
 * Tailored to Kulayan's authentic brand voice, real Etsy catalog specs,
 * exact sizing guide, and jewel-toned botanical color palette.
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
  siteUrl: 'https://kulayan.com',
  social: {
    instagramUrl: 'https://www.instagram.com/shopkulayan/',
    instagramHandle: '@ShopKulayan',
    etsyUrl: 'https://www.etsy.com/shop/Kulayan',
  },
  tagline:
    'Vibrant organic bamboo essentials and silky travel kimono robes, designed in California and ethically sewn in small batches.',
  locationNote: 'Designed in California · Small-batch made in Manila since 2009',
  announcement:
    'Free U.S. shipping over $70 · 7,400+ orders shipped · Organic bamboo & silky travel kimonos',
  freeShippingThreshold: 70,
  currencySymbol: '$',
  ratingSummary: {
    score: '4.8',
    countLabel: '2,237+ verified Etsy reviews',
  },
  navLinks: [
    {label: 'Shop All', to: '/collections/all'},
    {label: 'Kimono Robes', to: '/collections/kimono-robes'},
    {label: 'Organic Tops', to: '/collections/organic-tops-and-wraps'},
    {label: 'Organic Undies', to: '/collections/organic-undies'},
    {label: 'Bridal Sets', to: '/l/bridal-party'},
  ],
  bundleTiers: [
    {minItems: 3, discountPercent: 15, label: '3+ items · Save 15%'},
    {minItems: 5, discountPercent: 20, label: '5+ items · Save 20%'},
  ] satisfies BundleTier[],
  trustPillars: [
    {
      title: '67% Bamboo · 28% Organic Cotton',
      description:
        'Our signature breathable organic knit with 5% spandex feels like a weightless second skin.',
    },
    {
      title: 'Wrinkle-Free Travel Kimonos',
      description:
        'Machine-washable silky robes that pack effortlessly, photograph beautifully on wedding mornings, and wear year-round.',
    },
    {
      title: 'Small-Batch Since 2009',
      description:
        'Designed in California and ethically sewn in Manila, with 7,400+ orders shipped.',
    },
    {
      title: 'Free U.S. Shipping $70+',
      description:
        'In-stock pieces ship from our California studio within 1–2 business days.',
    },
  ],
  sizeGuide: {
    note: 'Measurements are Bust (not bra size), Waist, and Hip in inches. Most of our organic bamboo pieces include 5% spandex for comfortable stretch, though our sizing runs slightly smaller than brands like Gap or J.Crew — size up if you prefer a relaxed fit.',
    rows: [
      {size: 'XS', us: '0–2', bust: '32"', waist: '26–28"', hip: '34"'},
      {size: 'S', us: '4–6', bust: '34"', waist: '28–30"', hip: '36"'},
      {size: 'M', us: '8–10', bust: '36"', waist: '30–32"', hip: '38"'},
      {size: 'L', us: '12–14', bust: '38"', waist: '32–34"', hip: '40"'},
      {size: 'XL', us: '16–18', bust: '40"', waist: '34–36"', hip: '42"'},
    ],
  },
  faqs: [
    {
      question: 'What are Kulayan garments made from?',
      answer:
        'Our organic tops, convertible infinity wraps, leggings, and undies are sewn from our signature 67% bamboo, 28% certified organic cotton, and 5% spandex jersey knit. Our Bohemian Kimono Robes are made from lightweight, machine-washable faux silk in vibrant prints.',
    },
    {
      question: 'How does Kulayan sizing run?',
      answer:
        'Our bamboo-cotton jersey has gentle four-way stretch, though overall our sizing runs slightly smaller than brands like Gap or J.Crew. If you’re between sizes or prefer a relaxed fit (especially in undies), we recommend sizing up.',
    },
    {
      question: 'How do I choose colors for multi-pack undies?',
      answer:
        'Before clicking Add to Bag on the product page, use the Color Preference field to list your favorite shades (for example: Blackberry, Earth Red, Black). Leave it blank and we’ll hand-pick a balanced assortment from our in-stock colors.',
    },
    {
      question: 'What is your return & exchange policy?',
      answer:
        'We gladly accept returns and exchanges on unworn regular apparel — just contact us within 7 days of delivery and ship items back within 14 days. For hygiene reasons, intimate items (undies) are final sale; discounted kimono robes and final-sale items are also non-refundable.',
    },
  ],
  featuredReviews: [
    {
      id: 'rev-1',
      author: 'Verified Etsy Buyer',
      rating: 5,
      title: 'Feels like a second skin',
      body: 'Amazing product. Absolutely love this underwear. Comfortable, consistently the right size and fit across colors, and so worth the money.',
      productLabel: 'Organic Bamboo & Cotton Boybriefs',
      verifiedSource: 'Verified Etsy Buyer',
    },
    {
      id: 'rev-2',
      author: 'Verified Etsy Buyer',
      rating: 5,
      title: 'Smooth, stretchy, and convertible',
      body: 'The material is so smooth, stretchy, and durable. I spent hours the day I got it playing around with different styles for wearing it!',
      productLabel: 'Convertible Bamboo Infinity Wrap Top',
      verifiedSource: 'Verified Etsy Buyer',
    },
    {
      id: 'rev-3',
      author: 'Verified Etsy Buyer',
      rating: 5,
      title: 'Beautifully made & lovely colors',
      body: 'I am fussy about my undies. These are sweet, beautifully made, lovely colors, and really comfy.',
      productLabel: 'Organic Bamboo Mid-Rise Panties',
      verifiedSource: 'Verified Etsy Buyer',
    },
  ] satisfies ReviewItem[],
} as const;

/**
 * Complete swatch map covering every real Kulayan colorway
 * (including Blackberry, Earth Red, Blue Indigo, Blue Mirage, Magenta, etc.).
 */
export const COLOR_SWATCH_MAP: Record<string, string> = {
  black: '#171417',
  'jet black': '#141214',
  white: '#fafaf9',
  'bridal white': '#fcfcfa',
  ivory: '#f6f1e5',
  cream: '#f3ece1',
  oatmeal: '#dfd6c7',
  beige: '#d8c8b2',
  sand: '#d4c3aa',
  nude: '#d9b9a0',
  champagne: '#eadbc8',
  taupe: '#9b8d80',
  brown: '#6b4c3b',
  espresso: '#3d281f',
  'earth red': '#9e423b',
  terracotta: '#b85c42',
  rust: '#a34a2c',
  gray: '#8c8c8c',
  grey: '#8c8c8c',
  'dark gray': '#47494e',
  'dark grey': '#47494e',
  'light gray': '#b5b8be',
  'light grey': '#b5b8be',
  charcoal: '#3b3d40',
  'heather gray': '#9ea2a6',
  slate: '#5e6b78',
  red: '#a8293b',
  ruby: '#981f38',
  crimson: '#9c2135',
  burgundy: '#6d1d2d',
  wine: '#691c2b',
  maroon: '#641b25',
  blackberry: '#522b47',
  berry: '#7a3b5e',
  magenta: '#a93769',
  blush: '#e6b8b8',
  'dusty rose': '#c78c93',
  rose: '#c87d87',
  pink: '#d87693',
  'hot pink': '#d93877',
  mauve: '#a87d8b',
  coral: '#df7366',
  peach: '#f0b296',
  orange: '#cf6435',
  mustard: '#c9972b',
  yellow: '#ddb73c',
  'golden yellow': '#d6a42b',
  plum: '#5c2d4a',
  purple: '#6b457d',
  lavender: '#b7a6cf',
  navy: '#1e2c4a',
  'blue indigo': '#3b537a',
  indigo: '#3b537a',
  'blue mirage': '#5c7d93',
  blue: '#3d638a',
  'dusty blue': '#758fa8',
  turquoise: '#2d8b96',
  teal: '#2a6f75',
  sage: '#7e937d',
  'sage green': '#7e937d',
  olive: '#687344',
  forest: '#2b4a36',
  'forest green': '#2b4a36',
  emerald: '#1e6b4f',
  mint: '#a7d3be',
  green: '#3c6e52',
};

export function resolveSwatchHex(
  colorName: string,
  fallback?: string | null,
): string {
  if (fallback && fallback.startsWith('#')) return fallback;
  const normalized = colorName
    .trim()
    .toLowerCase()
    .replace(/\s*-\s*(xs\/s|m\/l|xl\/2xl|3x\/4xl|short|petite).*$/i, '')
    .trim();
  return COLOR_SWATCH_MAP[normalized] ?? '#9a8992';
}
