import React from 'react';
import type {
  BrandProfile,
  CardThemeId,
  QuoteValidityDays,
} from '../types/quoto';
import {
  calculateExpiryDate,
  formatMoney,
  formatShortDate,
  getBrandInitials,
} from '../utils/pricing';

/**
 * STRICT PUBLIC BOUNDARY:
 * QuoteCard intentionally accepts ONLY customer-facing properties.
 * Raw costs, itemized expenses, profit percentages, and net profit
 * cannot be passed into or rendered by this component.
 */
export interface QuoteCardProps {
  brand: BrandProfile;
  referenceCode: string;
  createdAt: string;
  orderTitle: string;
  orderNote: string;
  customerName: string;
  finalPrice: number;
  depositEnabled: boolean;
  depositPercent: number;
  depositAmount: number;
  balanceAmount: number;
  validityDays: QuoteValidityDays;
  theme: CardThemeId;
}

interface ThemeTokens {
  surface: string;
  outerBorder: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  divider: string;
  accentText: string;
  pricePanelBg: string;
  pricePanelBorder: string;
  monogramBg: string;
  monogramText: string;
  monogramBorder: string;
}

const CARD_THEMES: Record<CardThemeId, ThemeTokens> = {
  ivory: {
    surface: '#FAF8F5',
    outerBorder: '#E5E2DC',
    inkPrimary: '#18181B',
    inkSecondary: '#52525B',
    inkMuted: '#71717A',
    divider: '#E5E2DC',
    accentText: '#18181B',
    pricePanelBg: '#F2EFE9',
    pricePanelBorder: '#E5E2DC',
    monogramBg: '#18181B',
    monogramText: '#FAF8F5',
    monogramBorder: '#18181B',
  },
  midnight: {
    surface: '#0E141B',
    outerBorder: 'rgba(212, 175, 55, 0.28)',
    inkPrimary: '#F8FAFC',
    inkSecondary: '#CBD5E1',
    inkMuted: '#94A3B8',
    divider: 'rgba(212, 175, 55, 0.22)',
    accentText: '#D4AF37',
    pricePanelBg: '#151E28',
    pricePanelBorder: 'rgba(212, 175, 55, 0.25)',
    monogramBg: '#151E28',
    monogramText: '#D4AF37',
    monogramBorder: 'rgba(212, 175, 55, 0.45)',
  },
  mist: {
    surface: '#EEF2F6',
    outerBorder: '#D5DEE8',
    inkPrimary: '#0F172A',
    inkSecondary: '#334155',
    inkMuted: '#475569',
    divider: '#D5DEE8',
    accentText: '#475569',
    pricePanelBg: '#E3E9F0',
    pricePanelBorder: '#CFD9E5',
    monogramBg: '#0F172A',
    monogramText: '#EEF2F6',
    monogramBorder: '#0F172A',
  },
};

export const QuoteCard: React.FC<QuoteCardProps> = ({
  brand,
  referenceCode,
  createdAt,
  orderTitle,
  orderNote,
  customerName,
  finalPrice,
  depositEnabled,
  depositPercent,
  depositAmount,
  balanceAmount,
  validityDays,
  theme,
}) => {
  const tokens = CARD_THEMES[theme];
  const displayBusinessName = brand.businessName.trim() || 'Your Studio';
  const displayOrderTitle = orderTitle.trim() || 'Custom Order Estimate';
  const trimmedCustomer = customerName.trim();
  const trimmedNote = orderNote.trim();
  const expiryDate = calculateExpiryDate(createdAt, validityDays);
  const formattedDate = formatShortDate(createdAt);
  const initials = getBrandInitials(displayBusinessName);

  const hasPaymentDetails = Boolean(
    brand.bankName.trim() ||
      brand.accountNumber.trim() ||
      brand.accountName.trim()
  );
  const hasContactInfo = Boolean(brand.contactInfo.trim());
  const showFooter = Boolean(validityDays || hasPaymentDetails || hasContactInfo);

  const formattedFinalPrice = formatMoney(finalPrice, brand.currency);
  const formattedDepositAmount = formatMoney(depositAmount, brand.currency);
  const formattedBalanceAmount = formatMoney(balanceAmount, brand.currency);

  const priceSizeClass =
    formattedFinalPrice.length <= 9
      ? 'text-[36px]'
      : formattedFinalPrice.length <= 12
        ? 'text-[28px]'
        : formattedFinalPrice.length <= 15
          ? 'text-[23px]'
          : 'text-[19px]';

  const splitSizeClass =
    Math.max(formattedDepositAmount.length, formattedBalanceAmount.length) >= 13
      ? 'text-[13.5px]'
      : 'text-[16px]';

  return (
    <article
      className="w-[420px] select-none overflow-hidden rounded-[16px] px-8 py-9"
      style={{
        backgroundColor: tokens.surface,
        color: tokens.inkPrimary,
        border: `1px solid ${tokens.outerBorder}`,
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Top Editorial Brand Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {brand.logoDataUrl ? (
            <img
              src={brand.logoDataUrl}
              alt={`${displayBusinessName} logo`}
              referrerPolicy="no-referrer"
              className="max-h-[40px] max-w-[120px] shrink-0 object-contain"
            />
          ) : (
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] font-serif text-[15px] font-semibold tracking-wide"
              style={{
                backgroundColor: tokens.monogramBg,
                color: tokens.monogramText,
                border: `1px solid ${tokens.monogramBorder}`,
              }}
              aria-hidden="true"
            >
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div
              className="truncate text-[15px] font-semibold tracking-[-0.01em]"
              style={{ color: tokens.inkPrimary }}
            >
              {displayBusinessName}
            </div>
            <div
              className="mt-0.5 text-[11px] font-medium tracking-[0.06em]"
              style={{ color: tokens.accentText }}
            >
              Price Quote
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <div
            className="text-[12px] font-semibold tracking-[0.03em]"
            style={{ color: tokens.inkPrimary }}
          >
            {referenceCode}
          </div>
          <div
            className="mt-0.5 text-[11.5px]"
            style={{ color: tokens.inkMuted }}
          >
            {formattedDate}
          </div>
        </div>
      </header>

      {/* Hairline Divider */}
      <div
        className="my-6 h-px w-full"
        style={{ backgroundColor: tokens.divider }}
      />

      {/* Recipient + Order Title & Note */}
      <div>
        {trimmedCustomer && (
          <p
            className="mb-2 text-[12.5px] font-medium"
            style={{ color: tokens.inkMuted }}
          >
            Prepared for{' '}
            <span style={{ color: tokens.inkPrimary }}>{trimmedCustomer}</span>
          </p>
        )}

        <h2
          className="font-serif text-[26px] font-semibold leading-[1.22] tracking-[-0.01em]"
          style={{
            color: tokens.inkPrimary,
            textWrap: 'balance',
          }}
        >
          {displayOrderTitle}
        </h2>

        {trimmedNote && (
          <p
            className="mt-2.5 whitespace-pre-line text-[13.5px] leading-[1.6]"
            style={{ color: tokens.inkSecondary }}
          >
            {trimmedNote}
          </p>
        )}
      </div>

      {/* Highlighted Total Price Block */}
      <div
        className="mt-7 rounded-[12px] p-5"
        style={{
          backgroundColor: tokens.pricePanelBg,
          border: `1px solid ${tokens.pricePanelBorder}`,
        }}
      >
        <div className="flex items-baseline justify-between gap-2">
          <span
            className="text-[12px] font-medium"
            style={{ color: tokens.inkMuted }}
          >
            Total Price
          </span>
          {validityDays && expiryDate && (
            <span
              className="text-[11.5px] font-medium tabular-nums"
              style={{ color: tokens.accentText }}
            >
              Valid for {validityDays} days
            </span>
          )}
        </div>

        <div
          className={`mt-2 whitespace-nowrap font-bold leading-none tracking-[-0.025em] tabular-nums ${priceSizeClass}`}
          style={{ color: tokens.inkPrimary }}
        >
          {formattedFinalPrice}
        </div>

        {depositEnabled && finalPrice > 0 && (
          <>
            <div
              className="my-4 h-px w-full"
              style={{ backgroundColor: tokens.divider }}
            />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div
                  className="text-[11.5px] font-medium"
                  style={{ color: tokens.inkMuted }}
                >
                  Deposit to Start ({depositPercent}%)
                </div>
                <div
                  className={`mt-1 whitespace-nowrap font-semibold tabular-nums ${splitSizeClass}`}
                  style={{ color: tokens.inkPrimary }}
                >
                  {formattedDepositAmount}
                </div>
              </div>
              <div className="text-right">
                <div
                  className="text-[11.5px] font-medium"
                  style={{ color: tokens.inkMuted }}
                >
                  Balance on Delivery
                </div>
                <div
                  className={`mt-1 whitespace-nowrap font-semibold tabular-nums ${splitSizeClass}`}
                  style={{ color: tokens.inkPrimary }}
                >
                  {formattedBalanceAmount}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer: Validity Date, Payment Details, Contact */}
      {showFooter && (
        <footer className="mt-6 space-y-4">
          {validityDays && expiryDate && (
            <div
              className="flex items-center justify-between text-[12px] tabular-nums"
              style={{ color: tokens.inkMuted }}
            >
              <span>Quote validity</span>
              <span
                className="font-medium"
                style={{ color: tokens.inkSecondary }}
              >
                Valid until {formatShortDate(expiryDate)}
              </span>
            </div>
          )}

          {hasPaymentDetails && (
            <div
              className="pt-4"
              style={{ borderTop: `1px solid ${tokens.divider}` }}
            >
              <div
                className="text-[11.5px] font-medium"
                style={{ color: tokens.inkMuted }}
              >
                Payment Details
              </div>
              <div className="mt-1.5 space-y-0.5 text-[13px] leading-snug">
                {brand.bankName.trim() && (
                  <div
                    className="font-medium"
                    style={{ color: tokens.inkSecondary }}
                  >
                    {brand.bankName.trim()}
                  </div>
                )}
                {brand.accountNumber.trim() && (
                  <div
                    className="text-[14.5px] font-semibold tracking-[0.02em] tabular-nums"
                    style={{ color: tokens.inkPrimary }}
                  >
                    {brand.accountNumber.trim()}
                  </div>
                )}
                {brand.accountName.trim() && (
                  <div style={{ color: tokens.inkSecondary }}>
                    {brand.accountName.trim()}
                  </div>
                )}
              </div>
            </div>
          )}

          {hasContactInfo && (
            <div
              className="pt-3.5 text-[12px] leading-relaxed"
              style={{
                borderTop: `1px solid ${tokens.divider}`,
                color: tokens.inkMuted,
              }}
            >
              {brand.contactInfo.trim()}
            </div>
          )}
        </footer>
      )}
    </article>
  );
};
