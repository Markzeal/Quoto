import type {
  BrandProfile,
  CostInputs,
  CurrencySymbol,
  ProfitMode,
  QuoteDraft,
  QuoteValidityDays,
} from '../types/quoto';

export const CURRENCIES: readonly CurrencySymbol[] = ['₦', '$', '£', '€'] as const;

export const CURRENCY_META: Record<
  CurrencySymbol,
  {
    code: string;
    name: string;
    locale: string;
    smallIncrement: number;
    largeIncrement: number;
    largeThreshold: number;
    depositStep: number;
    depositStepThreshold: number;
  }
> = {
  '₦': {
    code: 'NGN',
    name: 'Nigerian Naira',
    locale: 'en-NG',
    smallIncrement: 500,
    largeIncrement: 1000,
    largeThreshold: 20000,
    depositStep: 100,
    depositStepThreshold: 1000,
  },
  '$': {
    code: 'USD',
    name: 'US Dollar',
    locale: 'en-US',
    smallIncrement: 5,
    largeIncrement: 10,
    largeThreshold: 200,
    depositStep: 1,
    depositStepThreshold: 10,
  },
  '£': {
    code: 'GBP',
    name: 'British Pound',
    locale: 'en-GB',
    smallIncrement: 5,
    largeIncrement: 10,
    largeThreshold: 200,
    depositStep: 1,
    depositStepThreshold: 10,
  },
  '€': {
    code: 'EUR',
    name: 'Euro',
    locale: 'en-IE',
    smallIncrement: 5,
    largeIncrement: 10,
    largeThreshold: 200,
    depositStep: 1,
    depositStepThreshold: 10,
  },
};

export interface PricingCalculationInput {
  costs: CostInputs;
  profitMode: ProfitMode;
  profitValue: string;
  smartRounding: boolean;
  depositEnabled: boolean;
  depositPercent: string;
  currency: CurrencySymbol;
}

export interface PricingCalculationResult {
  totalCost: number;
  baseProfit: number;
  unroundedPrice: number;
  finalPrice: number;
  roundingLift: number;
  netProfit: number;
  /** Net profit as a percentage of total cost (markup %) */
  effectiveMarkupPercent: number;
  /** Net profit as a percentage of final customer price (gross margin %) */
  effectiveMarginPercent: number;
  depositPercentClamped: number;
  depositAmount: number;
  balanceAmount: number;
  hasAnyInput: boolean;
}

function roundToCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundToOneDecimal(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

/**
 * Safely parses a user-entered numeric string (commas, whitespace tolerated)
 * into a non-negative finite number.
 */
export function parseAmount(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  // Handle multiple dots gracefully by keeping only the first
  const parts = cleaned.split('.');
  const normalized =
    parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

/**
 * Sanitizes raw user text while typing into a decimal numeric field.
 */
export function sanitizeNumericInput(raw: string): string {
  const stripped = raw.replace(/[^0-9.]/g, '');
  const firstDot = stripped.indexOf('.');
  if (firstDot === -1) return stripped;
  const before = stripped.slice(0, firstDot);
  const after = stripped.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
  return `${before}.${after}`;
}

export function calculateTotalCost(costs: CostInputs): number {
  const sum =
    parseAmount(costs.materials) +
    parseAmount(costs.labor) +
    parseAmount(costs.packaging) +
    parseAmount(costs.delivery) +
    parseAmount(costs.buffer);
  return roundToCents(sum);
}

/**
 * Rounds a raw selling price UP to the nearest clean selling increment
 * based on currency rules:
 * - ₦: nearest ₦500, or ₦1,000 when above ₦20,000
 * - $, £, €: nearest 5, or 10 when above 200
 */
export function roundCleanPrice(
  rawPrice: number,
  currency: CurrencySymbol
): number {
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) return 0;
  const meta = CURRENCY_META[currency];
  const increment =
    rawPrice > meta.largeThreshold ? meta.largeIncrement : meta.smallIncrement;
  // Guard against floating point noise like 20000.000000000004
  const normalized = roundToCents(rawPrice);
  const rounded = Math.ceil(normalized / increment) * increment;
  return roundToCents(rounded);
}

/**
 * Computes a clean Deposit to Start and exact Balance on Delivery
 * so Deposit + Balance always equals Final Price exactly.
 */
export function calculateDepositSplit(
  finalPrice: number,
  depositPercentRaw: number,
  currency: CurrencySymbol
): { depositAmount: number; balanceAmount: number; clampedPercent: number } {
  const clampedPercent = Math.min(100, Math.max(0, depositPercentRaw));
  if (finalPrice <= 0 || clampedPercent <= 0) {
    return {
      depositAmount: 0,
      balanceAmount: roundToCents(Math.max(0, finalPrice)),
      clampedPercent,
    };
  }
  if (clampedPercent >= 100) {
    return {
      depositAmount: roundToCents(finalPrice),
      balanceAmount: 0,
      clampedPercent,
    };
  }

  const rawDeposit = finalPrice * (clampedPercent / 100);
  const meta = CURRENCY_META[currency];

  let cleanDeposit: number;
  if (finalPrice >= meta.depositStepThreshold) {
    cleanDeposit = Math.round(rawDeposit / meta.depositStep) * meta.depositStep;
  } else {
    cleanDeposit = roundToCents(rawDeposit);
  }

  cleanDeposit = Math.min(finalPrice, Math.max(0, roundToCents(cleanDeposit)));
  const balanceAmount = roundToCents(finalPrice - cleanDeposit);

  return {
    depositAmount: cleanDeposit,
    balanceAmount,
    clampedPercent,
  };
}

/**
 * Core pricing engine. Completely pure and side-effect free.
 */
export function calculatePricing(
  input: PricingCalculationInput
): PricingCalculationResult {
  const totalCost = calculateTotalCost(input.costs);
  const profitNumeric = parseAmount(input.profitValue);

  const baseProfit =
    input.profitMode === 'percent'
      ? roundToCents(totalCost * (profitNumeric / 100))
      : roundToCents(profitNumeric);

  const unroundedPrice = roundToCents(totalCost + baseProfit);
  const finalPrice = input.smartRounding
    ? roundCleanPrice(unroundedPrice, input.currency)
    : unroundedPrice;

  const roundingLift = roundToCents(Math.max(0, finalPrice - unroundedPrice));
  const netProfit = roundToCents(finalPrice - totalCost);

  const effectiveMarkupPercent =
    totalCost > 0 ? roundToOneDecimal((netProfit / totalCost) * 100) : 0;
  const effectiveMarginPercent =
    finalPrice > 0 ? roundToOneDecimal((netProfit / finalPrice) * 100) : 0;

  const depositPercentRaw = parseAmount(input.depositPercent);
  const split = input.depositEnabled
    ? calculateDepositSplit(finalPrice, depositPercentRaw, input.currency)
    : {
        depositAmount: 0,
        balanceAmount: finalPrice,
        clampedPercent: Math.min(100, Math.max(0, depositPercentRaw)),
      };

  const hasAnyInput = totalCost > 0 || profitNumeric > 0;

  return {
    totalCost,
    baseProfit,
    unroundedPrice,
    finalPrice,
    roundingLift,
    netProfit,
    effectiveMarkupPercent,
    effectiveMarginPercent,
    depositPercentClamped: split.clampedPercent,
    depositAmount: split.depositAmount,
    balanceAmount: split.balanceAmount,
    hasAnyInput,
  };
}

/**
 * Formats a numeric value with its currency symbol cleanly for display and export.
 */
export function formatMoney(
  amount: number,
  currency: CurrencySymbol
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isNegative = safeAmount < 0;
  const abs = Math.abs(safeAmount);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.004;

  const formattedNumber = new Intl.NumberFormat(CURRENCY_META[currency].locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(abs);

  return `${isNegative ? '-' : ''}${currency}${formattedNumber}`;
}

export function generateQuoteReference(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `QT-${num}`;
}

export function calculateExpiryDate(
  createdAtIso: string,
  validityDays: QuoteValidityDays
): Date | null {
  if (!validityDays) return null;
  const base = new Date(createdAtIso);
  if (Number.isNaN(base.getTime())) return null;
  const expiry = new Date(base.getTime());
  expiry.setDate(expiry.getDate() + validityDays);
  return expiry;
}

export function formatShortDate(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getBrandInitials(businessName: string): string {
  const trimmed = businessName.trim();
  if (!trimmed) return 'Q';
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function slugifyOrderTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'quote';
}

/**
 * Generates a clean, customer-facing plain-text quote ready for WhatsApp / Instagram DMs.
 * Strictly NEVER includes raw costs, profit %, or net profit.
 */
export function formatWhatsAppQuote(params: {
  brand: BrandProfile;
  draft: QuoteDraft;
  pricing: PricingCalculationResult;
}): string {
  const { brand, draft, pricing } = params;
  const lines: string[] = [];

  const brandTitle = brand.businessName.trim() || 'Price Quote';
  lines.push(`*${brandTitle.toUpperCase()}*`);
  lines.push(`Quote ${draft.referenceCode} · ${formatShortDate(draft.createdAt)}`);
  lines.push('');

  if (draft.customerName.trim()) {
    lines.push(`Prepared for ${draft.customerName.trim()}`);
  }

  const orderTitle = draft.orderTitle.trim() || 'Custom Order';
  lines.push(`*${orderTitle}*`);

  if (draft.orderNote.trim()) {
    lines.push(draft.orderNote.trim());
  }

  lines.push('');
  lines.push(`*Total: ${formatMoney(pricing.finalPrice, brand.currency)}*`);

  if (draft.depositEnabled && pricing.finalPrice > 0) {
    lines.push(
      `Deposit to start (${pricing.depositPercentClamped}%): ${formatMoney(
        pricing.depositAmount,
        brand.currency
      )}`
    );
    lines.push(
      `Balance on delivery: ${formatMoney(pricing.balanceAmount, brand.currency)}`
    );
  }

  if (draft.validityDays) {
    const expiry = calculateExpiryDate(draft.createdAt, draft.validityDays);
    const expiryText = expiry ? ` (until ${formatShortDate(expiry)})` : '';
    lines.push('');
    lines.push(`Valid for ${draft.validityDays} days${expiryText}`);
  }

  const hasPayment =
    brand.bankName.trim() ||
    brand.accountNumber.trim() ||
    brand.accountName.trim();

  if (hasPayment) {
    lines.push('');
    lines.push('*Payment Details*');
    if (brand.bankName.trim()) lines.push(brand.bankName.trim());
    if (brand.accountNumber.trim()) lines.push(brand.accountNumber.trim());
    if (brand.accountName.trim()) lines.push(brand.accountName.trim());
  }

  if (brand.contactInfo.trim()) {
    lines.push('');
    lines.push(`Contact: ${brand.contactInfo.trim()}`);
  }

  return lines.join('\n');
}
