import {BRAND_CONFIG, type ReviewItem} from '~/config/brand';
import migratedReviewsData from './migrated-reviews.json';

export interface MigratedReviewPayload {
  shopName: string;
  reviewAverage: number | null;
  reviewCount: number;
  featured?: Array<{
    rating: number;
    review: string;
    productTitle?: string | null;
    productHandle?: string | null;
    createdAt: string;
  }>;
  reviewsByHandle: Record<
    string,
    Array<{rating: number; review: string; createdAt: string}>
  >;
}

const MIGRATED_REVIEWS = migratedReviewsData as MigratedReviewPayload | null;

function dedupeReviews(items: ReviewItem[]): ReviewItem[] {
  const seen = new Set<string>();
  const out: ReviewItem[] = [];
  for (const item of items) {
    const sig = item.body.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
    if (!sig || seen.has(sig)) continue;
    seen.add(sig);
    out.push(item);
  }
  return out;
}

export function getShopRatingSummary() {
  if (MIGRATED_REVIEWS && MIGRATED_REVIEWS.reviewCount > 0) {
    return {
      score: MIGRATED_REVIEWS.reviewAverage
        ? MIGRATED_REVIEWS.reviewAverage.toFixed(1)
        : BRAND_CONFIG.ratingSummary.score,
      count: MIGRATED_REVIEWS.reviewCount,
      countLabel: `${MIGRATED_REVIEWS.reviewCount.toLocaleString()}+ verified Etsy reviews`,
    };
  }
  return {
    ...BRAND_CONFIG.ratingSummary,
    count: 2237,
  };
}

function formatReviewBody(text: string): string {
  const cleaned = text.trim().replace(/\s+,/g, ', ').replace(/\s{2,}/g, ' ');
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : cleaned;
}

export function getFeaturedShopReviews(): ReviewItem[] {
  const featured = MIGRATED_REVIEWS?.featured ?? [];
  const candidates: ReviewItem[] = featured
    .filter(
      (r) =>
        r.rating === 5 &&
        r.review.trim().length >= 65 &&
        r.review.trim().length <= 240 &&
        !/missing point|no tags is ideal/i.test(r.review),
    )
    .map((r, idx) => ({
      id: `etsy-feat-${idx}`,
      author: 'Verified Etsy Buyer',
      rating: r.rating,
      title: r.productTitle || 'Verified 5-Star Review',
      body: formatReviewBody(r.review),
      productLabel: r.productTitle ?? undefined,
      verifiedSource: 'Verified Etsy Buyer',
      dateLabel: new Date(r.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      }),
    }));

  const unique = dedupeReviews(candidates);
  const diverse: ReviewItem[] = [];
  const seenProducts = new Set<string>();
  for (const item of unique) {
    const key = (item.productLabel || item.id).toLowerCase();
    if (seenProducts.has(key)) continue;
    seenProducts.add(key);
    diverse.push(item);
    if (diverse.length === 3) break;
  }

  return diverse.length >= 3 ? diverse : [...BRAND_CONFIG.featuredReviews];
}

export function getReviewsForProduct(handle: string): ReviewItem[] {
  const raw = MIGRATED_REVIEWS?.reviewsByHandle?.[handle];
  if (raw && raw.length > 0) {
    const mapped: ReviewItem[] = raw
      .filter((r) => r.rating >= 4 && r.review.trim().length > 15)
      .map((r, idx) => ({
        id: `${handle}-${idx}`,
        author: 'Verified Etsy Buyer',
        rating: r.rating,
        title: r.rating === 5 ? '5-Star Verified Review' : 'Verified Review',
        body: r.review.trim(),
        verifiedSource: 'Verified Etsy Buyer',
        dateLabel: new Date(r.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        }),
      }));

    const unique = dedupeReviews(mapped);
    if (unique.length >= 3) return unique.slice(0, 3);
    const pad = getFeaturedShopReviews().filter(
      (f) => !unique.some((u) => u.body === f.body),
    );
    return [...unique, ...pad].slice(0, 3);
  }

  return getFeaturedShopReviews();
}
