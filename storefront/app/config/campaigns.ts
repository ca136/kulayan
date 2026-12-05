export interface CampaignPackageTier {
  id: string;
  name: string;
  subtitle: string;
  badge?: string;
  itemCount: number;
  savingsLabel: string;
  highlights: string[];
  recommended?: boolean;
}

export interface CampaignConfig {
  slug: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  secondaryCtaLabel?: string;
  secondaryCtaTo?: string;
  heroBadge: string;
  colorPaletteTitle: string;
  colorPalette: Array<{name: string; hex: string}>;
  packages: CampaignPackageTier[];
  benefits: Array<{title: string; body: string}>;
  testimonial: {
    quote: string;
    author: string;
    detail: string;
  };
  faqs: Array<{question: string; answer: string}>;
  /** Optional Shopify collection handle to feature on this landing page (falls back to all products) */
  featuredCollectionHandle?: string;
}

export const CAMPAIGNS: Record<string, CampaignConfig> = {
  'bridal-party': {
    slug: 'bridal-party',
    eyebrow: 'Bridal Getting-Ready Collection',
    headline: 'Silky kimono robes your bridesmaids will actually wear again.',
    subheadline:
      'Skip stiff, see-through wedding robes. Our richly hued, machine-washable travel kimono robes drape effortlessly for wedding morning photos, pack wrinkle-free for honeymoons, and double as resort coverups long after.',
    ctaLabel: 'Build Your Bridal Package',
    secondaryCtaLabel: 'Browse All Kimono Robes',
    secondaryCtaTo: '/collections/kimono-robes',
    heroBadge: 'Ships in 1–2 business days · Machine washable · Mix & match sizes',
    featuredCollectionHandle: 'kimono-robes',
    colorPaletteTitle: 'Curated Wedding Morning Shades',
    colorPalette: [
      {name: 'Bridal Ivory', hex: '#f6f1e5'},
      {name: 'Champagne', hex: '#eadbc8'},
      {name: 'Dusty Rose', hex: '#c78c93'},
      {name: 'Sage Green', hex: '#8c9e86'},
      {name: 'Terracotta', hex: '#b85c42'},
      {name: 'Deep Espresso', hex: '#3d281f'},
    ],
    packages: [
      {
        id: 'intimate-party',
        name: 'Intimate Trio',
        subtitle: 'Bride + 2 Bridesmaids (3 pieces)',
        itemCount: 3,
        savingsLabel: 'Save 15%',
        highlights: [
          'Mix any sizes XS–XL across your group',
          'Coordinate matching or tonal shades',
          'Free priority U.S. shipping included',
        ],
      },
      {
        id: 'classic-party',
        name: 'Classic Bridal Party',
        subtitle: 'Bride + 4 Bridesmaids (5 pieces)',
        badge: 'Most Popular',
        itemCount: 5,
        savingsLabel: 'Save 20%',
        recommended: true,
        highlights: [
          'Ivory bride piece + 4 bridesmaid shades',
          'Each piece individually folded in gift-ready wrap',
          'Easy size exchanges within 14 days on unworn regular apparel',
        ],
      },
      {
        id: 'full-suite',
        name: 'Full Wedding Morning Suite',
        subtitle: 'Bride + Moms + Bridesmaids (8+ pieces)',
        itemCount: 8,
        savingsLabel: 'Save 25%',
        highlights: [
          'Ideal for bride, bridesmaids & mothers of the couple',
          'Mix robes, wrap tops, and organic lounge essentials',
          'Expedited fulfillment from our California studio',
        ],
      },
    ],
    benefits: [
      {
        title: 'Photogenic Rich Drape',
        body: 'Richly hued botanical & paisley prints photograph beautifully in natural morning light and convert into a resort wrap or coverup.',
      },
      {
        title: 'Inclusive, Forgiving Sizing',
        body: 'Relaxed wrap silhouettes (XS/S through 3X/4XL in Short & Knee Length) flatter every body type without stressful measurements.',
      },
      {
        title: 'Wrinkle-Free & Ready to Ship',
        body: 'Machine washable, suitcase-friendly, and already sewn in small batches—ships in 1–2 business days from California.',
      },
    ],
    testimonial: {
      quote:
        'I ordered five bamboo sets for my wedding morning and every single bridesmaid texted me weeks later saying it’s the softest thing they own.',
      author: 'Claire T.',
      detail: 'Ordered 5 sets · Sage & Ivory',
    },
    faqs: [
      {
        question: 'Can I mix different sizes and colors in one bridal order?',
        answer:
          'Absolutely. Add each bridesmaid’s size and preferred color to your bag below—bundle savings apply automatically at checkout.',
      },
      {
        question: 'How soon before the wedding should we order?',
        answer:
          'Because Kulayan pieces are produced in small batches, once a color/size sells through it may not restock. In-stock orders ship within 1–2 business days from California.',
      },
      {
        question: 'What if a bridesmaid needs a different size?',
        answer:
          'We offer easy 14-day returns and exchanges on unworn regular apparel—contact us within 7 days of delivery. Discounted kimono robes are final sale.',
      },
    ],
  },
  'essentials-bundle': {
    slug: 'essentials-bundle',
    eyebrow: 'Build Your Daily Rotation',
    headline: 'Refresh your top drawer with breathable organic bamboo & cotton.',
    subheadline:
      'Ultra-soft essentials designed to disappear under clothing, breathe all day, and replace synthetic basics for good. Mix any silhouettes, colors, and sizes.',
    ctaLabel: 'Start Building Your Bundle',
    secondaryCtaLabel: 'Shop Organic Tops',
    secondaryCtaTo: '/collections/organic-tops-and-wraps',
    heroBadge: 'Save up to 20% when you bundle 3+ or 5+ pieces',
    featuredCollectionHandle: 'organic-tops-and-wraps',
    colorPaletteTitle: 'Everyday Earth-Toned Palette',
    colorPalette: [
      {name: 'Jet Black', hex: '#1c1917'},
      {name: 'Oatmeal', hex: '#dfd6c7'},
      {name: 'Sage', hex: '#8c9e86'},
      {name: 'Terracotta', hex: '#b85c42'},
      {name: 'Charcoal', hex: '#3b3d40'},
      {name: 'Dusty Rose', hex: '#c78c93'},
    ],
    packages: [
      {
        id: 'trio-pack',
        name: 'The 3-Piece Starter',
        subtitle: 'Try your favorite silhouettes',
        itemCount: 3,
        savingsLabel: 'Save 15%',
        highlights: [
          'Mix any styles, colors & sizes',
          'Certified organic bamboo & cotton blend',
          'Ships fast in plastic-free packaging',
        ],
      },
      {
        id: 'weekday-five',
        name: 'The 5-Piece Rotation',
        subtitle: 'A full week of breathable comfort',
        badge: 'Best Value',
        itemCount: 5,
        savingsLabel: 'Save 20%',
        recommended: true,
        highlights: [
          'Our highest-converting everyday pack',
          'Qualifies for free U.S. shipping',
          '14-day returns & exchanges on unworn apparel',
        ],
      },
      {
        id: 'wardrobe-seven',
        name: 'The Complete Drawer Refresh',
        subtitle: '7+ organic essentials',
        itemCount: 7,
        savingsLabel: 'Save 20% + Free Ship',
        highlights: [
          'Combine undies, wrap tops & loungewear',
          'Zero synthetics touching your skin',
          'Priority studio fulfillment',
        ],
      },
    ],
    benefits: [
      {
        title: 'Naturally Breathable',
        body: 'Organic bamboo and cotton wick moisture and keep skin cool without harsh chemical finishes.',
      },
      {
        title: 'Zero-Dig Soft Bands',
        body: 'Thoughtful construction lies flat under fitted jeans, dresses, and activewear.',
      },
      {
        title: 'Built for Real Washes',
        body: 'Mid-weight knit retains its color and recovery long after fast-fashion basics pill.',
      },
    ],
    testimonial: {
      quote:
        'Switched my entire drawer to Kulayan. The organic cotton-bamboo blend feels weightless and holds up better than brands twice the price.',
      author: 'Hannah M.',
      detail: 'Verified Repeat Buyer · 6+ pieces',
    },
    faqs: [
      {
        question: 'Can I mix tops, robes, and undergarments in the same bundle?',
        answer:
          'Yes! Add any 3 or 5+ pieces from the builder below directly to your cart.',
      },
      {
        question: 'How does sizing run?',
        answer:
          'Our silhouettes run true to U.S. sizing with comfortable stretch. Check the Size Guide on any product if you are between sizes.',
      },
    ],
  },
};

export function getCampaignBySlug(slug?: string): CampaignConfig | null {
  if (!slug) return null;
  return CAMPAIGNS[slug] ?? null;
}
