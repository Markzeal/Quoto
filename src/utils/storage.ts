import type { BrandProfile, QuoteDraft, SavedQuote } from '../types/quoto';
import { generateQuoteReference } from './pricing';

const BRAND_PROFILE_KEY = 'quoto_brand_profile_v1';
const RECENT_QUOTES_KEY = 'quoto_recent_quotes_v1';
const ACTIVE_DRAFT_KEY = 'quoto_active_draft_v1';

const MAX_RECENT_QUOTES = 5;
const MAX_LOGO_WIDTH = 200;

export const DEFAULT_BRAND_PROFILE: BrandProfile = {
  businessName: '',
  currency: '₦',
  contactInfo: '',
  bankName: '',
  accountNumber: '',
  accountName: '',
  logoDataUrl: null,
};

export function createEmptyDraft(): QuoteDraft {
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    referenceCode: generateQuoteReference(),
    createdAt: new Date().toISOString(),
    orderTitle: '',
    orderNote: '',
    customerName: '',
    costs: {
      materials: '',
      labor: '',
      packaging: '',
      delivery: '',
      buffer: '',
    },
    profitMode: 'percent',
    profitValue: '30',
    smartRounding: true,
    depositEnabled: false,
    depositPercent: '50',
    validityDays: 7,
    theme: 'ivory',
  };
}

export function createExampleDraft(): QuoteDraft {
  return {
    id: `q_example_${Date.now()}`,
    referenceCode: generateQuoteReference(),
    createdAt: new Date().toISOString(),
    orderTitle: 'Custom 2-Piece Linen Set',
    orderNote: 'Includes tailored wide-leg trousers & relaxed top · Ready in 5 days',
    customerName: 'Amara Okafor',
    costs: {
      materials: '18500',
      labor: '12000',
      packaging: '2500',
      delivery: '3000',
      buffer: '1500',
    },
    profitMode: 'percent',
    profitValue: '35',
    smartRounding: true,
    depositEnabled: true,
    depositPercent: '50',
    validityDays: 7,
    theme: 'ivory',
  };
}

export const EXAMPLE_BRAND_PROFILE: BrandProfile = {
  businessName: 'Atelier Kemi',
  currency: '₦',
  contactInfo: 'WhatsApp: +234 809 555 0148 · @atelierkemi',
  bankName: 'GTBank',
  accountNumber: '0124 889 402',
  accountName: 'Atelier Kemi Studio',
  logoDataUrl: null,
};

export function loadBrandProfile(): BrandProfile {
  try {
    const raw = window.localStorage.getItem(BRAND_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_BRAND_PROFILE };
    const parsed = JSON.parse(raw) as Partial<BrandProfile>;
    return {
      ...DEFAULT_BRAND_PROFILE,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_BRAND_PROFILE };
  }
}

export function saveBrandProfile(profile: BrandProfile): void {
  try {
    window.localStorage.setItem(BRAND_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Gracefully ignore storage quota errors
  }
}

export function loadActiveDraft(): QuoteDraft {
  try {
    const raw = window.localStorage.getItem(ACTIVE_DRAFT_KEY);
    if (!raw) return createEmptyDraft();
    const parsed = JSON.parse(raw) as Partial<QuoteDraft>;
    const base = createEmptyDraft();
    return {
      ...base,
      ...parsed,
      costs: {
        ...base.costs,
        ...(parsed.costs ?? {}),
      },
    };
  } catch {
    return createEmptyDraft();
  }
}

export function saveActiveDraft(draft: QuoteDraft): void {
  try {
    window.localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Gracefully ignore storage errors
  }
}

export function loadRecentQuotes(): SavedQuote[] {
  try {
    const raw = window.localStorage.getItem(RECENT_QUOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_RECENT_QUOTES) as SavedQuote[];
  } catch {
    return [];
  }
}

export function saveRecentQuote(entry: SavedQuote): SavedQuote[] {
  const existing = loadRecentQuotes();
  const filtered = existing.filter(
    (item) =>
      item.id !== entry.id &&
      item.draft.referenceCode !== entry.draft.referenceCode
  );
  const next = [entry, ...filtered].slice(0, MAX_RECENT_QUOTES);
  try {
    window.localStorage.setItem(RECENT_QUOTES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function deleteRecentQuote(id: string): SavedQuote[] {
  const existing = loadRecentQuotes();
  const next = existing.filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(RECENT_QUOTES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

/**
 * Resizes and compresses an uploaded logo image using an offscreen HTML5 canvas
 * to max 200px wide (WebP with PNG fallback) so localStorage never overflows.
 */
export function compressBrandLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please upload an image file (PNG, JPG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = img.width > MAX_LOGO_WIDTH ? MAX_LOGO_WIDTH / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process logo image.'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // Prefer compact WebP (supports transparency), fall back to PNG if unsupported
        const webpUrl = canvas.toDataURL('image/webp', 0.88);
        if (webpUrl.startsWith('data:image/webp')) {
          resolve(webpUrl);
        } else {
          resolve(canvas.toDataURL('image/png'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
