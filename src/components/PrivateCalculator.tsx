import React from 'react';
import { RotateCcw } from 'lucide-react';
import type {
  CostInputs,
  CurrencySymbol,
  ProfitMode,
  QuoteDraft,
  QuoteValidityDays,
} from '../types/quoto';
import {
  CURRENCY_META,
  formatMoney,
  sanitizeNumericInput,
  type PricingCalculationResult,
} from '../utils/pricing';

interface PrivateCalculatorProps {
  draft: QuoteDraft;
  currency: CurrencySymbol;
  pricing: PricingCalculationResult;
  onUpdateDraft: (updater: (prev: QuoteDraft) => QuoteDraft) => void;
  onResetDraft: () => void;
}

const COST_FIELDS: Array<{
  key: keyof CostInputs;
  label: string;
  placeholder: string;
  optional?: boolean;
}> = [
  { key: 'materials', label: 'Materials / Ingredients', placeholder: '0' },
  { key: 'labor', label: 'Labor / Time', placeholder: '0' },
  { key: 'packaging', label: 'Packaging', placeholder: '0' },
  { key: 'delivery', label: 'Logistics / Delivery', placeholder: '0' },
  { key: 'buffer', label: 'Extra / Buffer', placeholder: '0', optional: true },
];

const PROFIT_PERCENT_PRESETS = ['20', '30', '50'] as const;
const DEPOSIT_PRESETS = ['50', '70'] as const;
const VALIDITY_OPTIONS: Array<{ value: QuoteValidityDays; label: string }> = [
  { value: 3, label: '3 Days' },
  { value: 7, label: '7 Days' },
  { value: 14, label: '14 Days' },
  { value: null, label: 'None' },
];

export const PrivateCalculator: React.FC<PrivateCalculatorProps> = ({
  draft,
  currency,
  pricing,
  onUpdateDraft,
  onResetDraft,
}) => {
  const currencyMeta = CURRENCY_META[currency];

  const blockInvalidNumberKeys = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
    }
  };

  const sanitizeNonNegative = (value: string, max?: number): string => {
    const stripped = value.replace(/[-+eE]/g, '');
    const clean = sanitizeNumericInput(stripped);
    if (clean === '') return '';
    const parsed = Number.parseFloat(clean);
    if (!Number.isFinite(parsed) || parsed < 0) return '0';
    if (typeof max === 'number' && parsed > max) return String(max);
    return clean;
  };

  const handleCostChange = (key: keyof CostInputs, value: string) => {
    const clean = sanitizeNonNegative(value);
    onUpdateDraft((prev) => ({
      ...prev,
      costs: {
        ...prev.costs,
        [key]: clean,
      },
    }));
  };

  const handleProfitModeChange = (mode: ProfitMode) => {
    onUpdateDraft((prev) => ({
      ...prev,
      profitMode: mode,
      profitValue:
        mode === 'percent' && prev.profitMode !== 'percent'
          ? '30'
          : mode === 'flat' && prev.profitMode !== 'flat'
            ? ''
            : prev.profitValue,
    }));
  };

  const handleProfitValueChange = (value: string) => {
    const clean = sanitizeNonNegative(value);
    onUpdateDraft((prev) => ({
      ...prev,
      profitValue: clean,
    }));
  };

  const handleDepositPercentChange = (value: string) => {
    const clamped = sanitizeNonNegative(value, 100);
    onUpdateDraft((prev) => ({
      ...prev,
      depositPercent: clamped,
    }));
  };

  const roundingRuleCopy =
    currency === '₦'
      ? 'Rounds up to nearest ₦500 (or ₦1,000 above ₦20,000)'
      : `Rounds up to nearest ${currency}${currencyMeta.smallIncrement} (or ${currency}${currencyMeta.largeIncrement} above ${currency}${currencyMeta.largeThreshold})`;

  return (
    <div className="space-y-6">
      {/* Subtle privacy orientation header */}
      <div className="flex items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.015em] text-[#F1F5F9]">
            Private Calculator
          </h1>
          <p className="mt-0.5 text-[13px] text-[#94A3B8]">
            Costs and profit stay strictly private — never shown to customers.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDraft}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-[#94A3B8] transition-colors hover:bg-[#131C26] hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] whitespace-nowrap"
          title="Start a fresh quote"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Quote</span>
        </button>
      </div>

      {/* Section 1: Order Details */}
      <section className="rounded-[16px] border border-slate-400/[0.14] bg-[#131C26] p-5 sm:p-6">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#F1F5F9]">
            Order Details
          </h2>
          <span className="text-[12px] text-[#94A3B8] tabular-nums">
            Ref {draft.referenceCode}
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="quoto-order-title"
              className="mb-1.5 block text-[13px] font-medium text-[#94A3B8]"
            >
              Order Title
            </label>
            <input
              id="quoto-order-title"
              type="text"
              value={draft.orderTitle}
              onChange={(e) =>
                onUpdateDraft((prev) => ({ ...prev, orderTitle: e.target.value }))
              }
              placeholder="e.g., Custom 2-Piece Linen Set"
              className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
            />
          </div>

          <div>
            <label
              htmlFor="quoto-order-note"
              className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[#94A3B8]"
            >
              <span>Short Note</span>
              <span className="text-[12px] font-normal text-[#64748B]">Optional</span>
            </label>
            <textarea
              id="quoto-order-note"
              rows={2}
              value={draft.orderNote}
              onChange={(e) =>
                onUpdateDraft((prev) => ({ ...prev, orderNote: e.target.value }))
              }
              placeholder="e.g., Includes tailored trousers & top · Ready in 5 days"
              className="w-full resize-none rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 py-2.5 text-base leading-relaxed text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[14px]"
            />
          </div>

          <div>
            <label
              htmlFor="quoto-customer-name"
              className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[#94A3B8]"
            >
              <span>Customer Name</span>
              <span className="text-[12px] font-normal text-[#64748B]">Optional</span>
            </label>
            <input
              id="quoto-customer-name"
              type="text"
              value={draft.customerName}
              onChange={(e) =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  customerName: e.target.value,
                }))
              }
              placeholder="Prepared for..."
              className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Private Cost Stack */}
      <section className="rounded-[16px] border border-slate-400/[0.14] bg-[#131C26] p-5 sm:p-6">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#F1F5F9]">
              Private Cost Stack
            </h2>
            <p className="mt-0.5 text-[12px] text-[#94A3B8]">
              Internal production & fulfillment costs
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-medium text-[#94A3B8]">Total Cost</div>
            <div className="text-[16px] font-semibold text-[#F1F5F9] tabular-nums">
              {formatMoney(pricing.totalCost, currency)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {COST_FIELDS.map((field, index) => {
            const isFullWidth = index === COST_FIELDS.length - 1;
            return (
              <div
                key={field.key}
                className={isFullWidth ? 'sm:col-span-2' : undefined}
              >
                <label
                  htmlFor={`cost-${field.key}`}
                  className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[#94A3B8]"
                >
                  <span>{field.label}</span>
                  {field.optional && (
                    <span className="text-[12px] font-normal text-[#64748B]">
                      Optional
                    </span>
                  )}
                </label>
                <div className="relative">
                  <span
                    className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] font-medium text-[#64748B]"
                    aria-hidden="true"
                  >
                    {currency}
                  </span>
                  <input
                    id={`cost-${field.key}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={draft.costs[field.key]}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleCostChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] pl-8 pr-3.5 text-base font-medium text-[#F1F5F9] placeholder:text-[#475569] tabular-nums transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Profit & Terms */}
      <section className="rounded-[16px] border border-slate-400/[0.14] bg-[#131C26] p-5 sm:p-6">
        <h2 className="mb-4 text-[15px] font-semibold tracking-[-0.01em] text-[#F1F5F9]">
          Profit & Terms
        </h2>

        {/* Profit Mode Segmented Switcher */}
        <div className="space-y-3.5">
          <div
            className="grid grid-cols-2 gap-1 rounded-[12px] bg-[#0E151D] p-1"
            role="tablist"
            aria-label="Profit mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={draft.profitMode === 'percent'}
              onClick={() => handleProfitModeChange('percent')}
              className={`min-h-[40px] rounded-[9px] px-3 text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                draft.profitMode === 'percent'
                  ? 'bg-[#1D2A38] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Target Profit %
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={draft.profitMode === 'flat'}
              onClick={() => handleProfitModeChange('flat')}
              className={`min-h-[40px] rounded-[9px] px-3 text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                draft.profitMode === 'flat'
                  ? 'bg-[#1D2A38] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Flat Profit ({currency})
            </button>
          </div>

          {draft.profitMode === 'percent' ? (
            <div className="flex flex-wrap items-center gap-2">
              {PROFIT_PERCENT_PRESETS.map((preset) => {
                const isSelected = draft.profitValue === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, profitValue: preset }))
                    }
                    className={`min-h-[44px] min-w-[60px] rounded-[12px] border px-3.5 text-[14px] font-medium tabular-nums transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                      isSelected
                        ? 'border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8]'
                        : 'border-slate-400/[0.14] bg-[#0E151D] text-[#94A3B8] hover:border-slate-400/30 hover:text-[#F1F5F9]'
                    }`}
                  >
                    {preset}%
                  </button>
                );
              })}

              <div className="relative min-w-[116px] flex-1">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Custom target profit percentage"
                  value={draft.profitValue}
                  onKeyDown={blockInvalidNumberKeys}
                  onChange={(e) => handleProfitValueChange(e.target.value)}
                  placeholder="Custom"
                  className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] pl-3.5 pr-8 text-base font-medium text-[#F1F5F9] placeholder:text-[#64748B] tabular-nums transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
                />
                <span
                  className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[14px] font-medium text-[#64748B]"
                  aria-hidden="true"
                >
                  %
                </span>
              </div>
            </div>
          ) : (
            <div className="relative">
              <span
                className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] font-medium text-[#64748B]"
                aria-hidden="true"
              >
                {currency}
              </span>
              <input
                type="text"
                inputMode="decimal"
                aria-label="Flat profit amount"
                value={draft.profitValue}
                onKeyDown={blockInvalidNumberKeys}
                onChange={(e) => handleProfitValueChange(e.target.value)}
                placeholder="Enter desired profit amount"
                className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] pl-8 pr-3.5 text-base font-medium text-[#F1F5F9] placeholder:text-[#64748B] tabular-nums transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
              />
            </div>
          )}
        </div>

        {/* Hairline Divider */}
        <div className="my-5 h-px bg-slate-400/[0.12]" />

        {/* Smart Clean Price Rounding Toggle */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[14px] font-medium text-[#F1F5F9]">
              Smart Clean Price
            </div>
            <p className="mt-0.5 text-[12.5px] leading-snug text-[#94A3B8]">
              {roundingRuleCopy}. Extra lift goes straight to your profit.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.smartRounding}
            aria-label="Toggle smart clean price rounding"
            onClick={() =>
              onUpdateDraft((prev) => ({
                ...prev,
                smartRounding: !prev.smartRounding,
              }))
            }
            className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131C26] ${
              draft.smartRounding ? 'bg-[#38BDF8]' : 'bg-[#263445]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-[#0B1117] transition-transform ${
                draft.smartRounding ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Hairline Divider */}
        <div className="my-5 h-px bg-slate-400/[0.12]" />

        {/* Optional Deposit Split Toggle */}
        <div className="space-y-3.5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[14px] font-medium text-[#F1F5F9]">
                Deposit Split
              </div>
              <p className="mt-0.5 text-[12.5px] leading-snug text-[#94A3B8]">
                Show deposit to start and balance on delivery on the quote card.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.depositEnabled}
              aria-label="Toggle deposit split"
              onClick={() =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  depositEnabled: !prev.depositEnabled,
                }))
              }
              className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131C26] ${
                draft.depositEnabled ? 'bg-[#38BDF8]' : 'bg-[#263445]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-[#0B1117] transition-transform ${
                  draft.depositEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {draft.depositEnabled && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {DEPOSIT_PRESETS.map((preset) => {
                  const isSelected = draft.depositPercent === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          depositPercent: preset,
                        }))
                      }
                      className={`min-h-[44px] min-w-[64px] rounded-[12px] border px-3.5 text-[14px] font-medium tabular-nums transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                        isSelected
                          ? 'border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8]'
                          : 'border-slate-400/[0.14] bg-[#0E151D] text-[#94A3B8] hover:border-slate-400/30 hover:text-[#F1F5F9]'
                      }`}
                    >
                      {preset}%
                    </button>
                  );
                })}
                <div className="relative min-w-[116px] flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Custom deposit percentage"
                    value={draft.depositPercent}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleDepositPercentChange(e.target.value)}
                    placeholder="Custom %"
                    className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] pl-3.5 pr-8 text-base font-medium text-[#F1F5F9] placeholder:text-[#64748B] tabular-nums transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
                  />
                  <span
                    className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[14px] font-medium text-[#64748B]"
                    aria-hidden="true"
                  >
                    %
                  </span>
                </div>
              </div>

              {pricing.finalPrice > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#94A3B8] tabular-nums">
                  <span>
                    Deposit:{' '}
                    <strong className="font-semibold text-[#F1F5F9]">
                      {formatMoney(pricing.depositAmount, currency)}
                    </strong>
                  </span>
                  <span>
                    Balance:{' '}
                    <strong className="font-semibold text-[#F1F5F9]">
                      {formatMoney(pricing.balanceAmount, currency)}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Hairline Divider */}
        <div className="my-5 h-px bg-slate-400/[0.12]" />

        {/* Quote Validity Selector */}
        <div>
          <div className="mb-2.5 text-[14px] font-medium text-[#F1F5F9]">
            Quote Validity
          </div>
          <div className="grid grid-cols-4 gap-1.5 rounded-[12px] bg-[#0E151D] p-1">
            {VALIDITY_OPTIONS.map((option) => {
              const isSelected = draft.validityDays === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      validityDays: option.value,
                    }))
                  }
                  className={`min-h-[40px] rounded-[9px] px-2 text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    isSelected
                      ? 'bg-[#1D2A38] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Private Profit Summary (Vendor-only readout) */}
        <div className="mt-6 border-t border-slate-400/[0.14] pt-5">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="text-[12px] text-[#94A3B8]">Total Cost</div>
              <div className="mt-1 text-[17px] font-semibold text-[#F1F5F9] tabular-nums">
                {formatMoney(pricing.totalCost, currency)}
              </div>
            </div>

            <div>
              <div className="text-[12px] text-[#94A3B8]">Net Profit</div>
              <div className="mt-1 text-[17px] font-semibold text-[#34D399] tabular-nums">
                {formatMoney(pricing.netProfit, currency)}
              </div>
              {pricing.finalPrice > 0 && (
                <div className="mt-0.5 text-[11.5px] text-[#34D399]/85 tabular-nums">
                  {pricing.effectiveMarginPercent}% margin
                </div>
              )}
            </div>

            <div className="text-right">
              <div className="text-[12px] text-[#94A3B8]">Customer Price</div>
              <div className="mt-1 text-[18px] font-bold text-[#F1F5F9] tabular-nums">
                {formatMoney(pricing.finalPrice, currency)}
              </div>
              {pricing.roundingLift > 0 && (
                <div className="mt-0.5 text-[11.5px] text-[#94A3B8] tabular-nums">
                  +{formatMoney(pricing.roundingLift, currency)} rounded
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
