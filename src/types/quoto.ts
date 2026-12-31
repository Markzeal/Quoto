export type CurrencySymbol = '₦' | '$' | '£' | '€';

export type ProfitMode = 'percent' | 'flat';

export type QuoteValidityDays = 3 | 7 | 14 | null;

export type CardThemeId = 'ivory' | 'midnight' | 'mist';

export interface CostInputs {
  materials: string;
  labor: string;
  packaging: string;
  delivery: string;
  buffer: string;
}

export interface BrandProfile {
  businessName: string;
  currency: CurrencySymbol;
  contactInfo: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  logoDataUrl: string | null;
}

export interface QuoteDraft {
  id: string;
  referenceCode: string;
  createdAt: string;
  orderTitle: string;
  orderNote: string;
  customerName: string;
  costs: CostInputs;
  profitMode: ProfitMode;
  profitValue: string;
  smartRounding: boolean;
  depositEnabled: boolean;
  depositPercent: string;
  validityDays: QuoteValidityDays;
  theme: CardThemeId;
}

export interface SavedQuote {
  id: string;
  savedAt: string;
  currency: CurrencySymbol;
  finalPrice: number;
  draft: QuoteDraft;
}
