import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Eye, Loader2, Share2 } from 'lucide-react';
import type { BrandProfile, CardThemeId, QuoteDraft } from '../types/quoto';
import type { PricingCalculationResult } from '../utils/pricing';
import { QuoteCard } from './QuoteCard';

interface QuotePreviewStudioProps {
  brand: BrandProfile;
  draft: QuoteDraft;
  pricing: PricingCalculationResult;
  isVisible: boolean;
  isSharing: boolean;
  isExporting: boolean;
  copiedText: boolean;
  onSelectTheme: (theme: CardThemeId) => void;
  onOpenPreviewModal: () => void;
  onShareCard: () => void;
  onDownloadPng: () => void;
  onCopyWhatsApp: () => void;
  onOpenBrandModal: () => void;
}

const THEME_OPTIONS: Array<{
  id: CardThemeId;
  label: string;
  swatchBg: string;
  swatchDot: string;
}> = [
  {
    id: 'ivory',
    label: 'Studio Ivory',
    swatchBg: '#FAF8F5',
    swatchDot: '#18181B',
  },
  {
    id: 'midnight',
    label: 'Midnight Editorial',
    swatchBg: '#0E141B',
    swatchDot: '#D4AF37',
  },
  {
    id: 'mist',
    label: 'Cool Mist',
    swatchBg: '#EEF2F6',
    swatchDot: '#475569',
  },
];

const CARD_DESIGN_WIDTH = 420;

export const QuotePreviewStudio: React.FC<QuotePreviewStudioProps> = ({
  brand,
  draft,
  pricing,
  isVisible,
  isSharing,
  isExporting,
  copiedText,
  onSelectTheme,
  onOpenPreviewModal,
  onShareCard,
  onDownloadPng,
  onCopyWhatsApp,
  onOpenBrandModal,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const innerCardRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  const measureStage = () => {
    const stageEl = stageRef.current;
    const cardEl = innerCardRef.current;
    if (!stageEl || !cardEl) return;

    const availableWidth = stageEl.clientWidth;
    if (availableWidth > 0) {
      const nextScale = Math.min(1, availableWidth / CARD_DESIGN_WIDTH);
      setScale(nextScale);
    }

    const measuredHeight = cardEl.offsetHeight;
    if (measuredHeight > 0) {
      setCardHeight(measuredHeight);
    }
  };

  useLayoutEffect(() => {
    if (!isVisible) return;
    measureStage();
    const rafId = window.requestAnimationFrame(measureStage);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isVisible,
    draft.orderTitle,
    draft.orderNote,
    draft.customerName,
    draft.depositEnabled,
    draft.depositPercent,
    draft.validityDays,
    draft.theme,
    pricing.finalPrice,
    brand.businessName,
    brand.currency,
    brand.bankName,
    brand.accountNumber,
    brand.accountName,
    brand.contactInfo,
    brand.logoDataUrl,
  ]);

  useEffect(() => {
    const stageEl = stageRef.current;
    const cardEl = innerCardRef.current;
    if (!stageEl || !cardEl) return;

    const observer = new ResizeObserver(() => {
      measureStage();
    });
    observer.observe(stageEl);
    observer.observe(cardEl);
    window.addEventListener('resize', measureStage);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measureStage);
    };
  }, []);

  const cardProps = {
    brand,
    referenceCode: draft.referenceCode,
    createdAt: draft.createdAt,
    orderTitle: draft.orderTitle,
    orderNote: draft.orderNote,
    customerName: draft.customerName,
    finalPrice: pricing.finalPrice,
    depositEnabled: draft.depositEnabled,
    depositPercent: pricing.depositPercentClamped,
    depositAmount: pricing.depositAmount,
    balanceAmount: pricing.balanceAmount,
    validityDays: draft.validityDays,
    theme: draft.theme,
  };

  const brandMissing = !brand.businessName.trim();
  const scaledWidth = Math.round(CARD_DESIGN_WIDTH * scale);
  const scaledHeight = cardHeight ? Math.ceil(cardHeight * scale) : undefined;

  return (
    <div className="space-y-4">
      {/* Studio Heading + Preview / Brand Prompt */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[#F1F5F9]">
            Customer Quote Card
          </h2>
          <p className="mt-0.5 text-[13px] text-[#94A3B8]">
            Live preview · tap card to inspect full size
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {brandMissing && (
            <button
              type="button"
              onClick={onOpenBrandModal}
              className="min-h-[38px] shrink-0 rounded-[10px] border border-slate-400/[0.16] px-3 text-[12.5px] font-medium text-[#38BDF8] transition-colors hover:border-[#38BDF8]/40 hover:bg-[#131C26] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              Add Brand
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPreviewModal}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[10px] border border-slate-400/[0.14] px-2.5 text-[12.5px] font-medium text-[#94A3B8] transition-colors hover:border-slate-400/30 hover:bg-[#131C26] hover:text-[#F1F5F9] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Curated 3-Theme Selector */}
      <div
        className="grid grid-cols-3 gap-1.5 rounded-[14px] border border-slate-400/[0.14] bg-[#131C26] p-1.5"
        role="radiogroup"
        aria-label="Quote card theme"
      >
        {THEME_OPTIONS.map((option) => {
          const isSelected = draft.theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectTheme(option.id)}
              className={`flex min-h-[42px] items-center justify-center gap-2 rounded-[10px] px-2.5 text-[12.5px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                isSelected
                  ? 'bg-[#1D2A38] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <span
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-400/30"
                style={{ backgroundColor: option.swatchBg }}
                aria-hidden="true"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: option.swatchDot }}
                />
              </span>
              <span className="truncate">{option.label}</span>
            </button>
          );
        })}
      </div>

      {/* Studio Preview Stage (bulletproof non-flex top-left scaling) */}
      <div className="rounded-[18px] border border-slate-400/[0.14] bg-[#0E151D] p-3.5 sm:p-4">
        <div ref={stageRef} className="w-full">
          <div
            role="button"
            tabIndex={0}
            aria-label="Open full-size quote card preview before downloading"
            onClick={onOpenPreviewModal}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenPreviewModal();
              }
            }}
            className="group relative mx-auto cursor-pointer overflow-hidden rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0E151D]"
            style={{
              width: `${scaledWidth}px`,
              height: scaledHeight ? `${scaledHeight}px` : undefined,
            }}
          >
            <div
              ref={innerCardRef}
              style={{
                width: `${CARD_DESIGN_WIDTH}px`,
                transformOrigin: 'top left',
                transform: `scale(${scale})`,
              }}
            >
              <QuoteCard {...cardProps} />
            </div>
          </div>
        </div>
      </div>

      {/* Share & Export Controls */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onShareCard}
          disabled={isSharing || isExporting}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B1117] transition hover:bg-[#7DD3FC] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1117]"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>{isSharing ? 'Preparing...' : 'Share Card'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onDownloadPng}
            disabled={isExporting || isSharing}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-[14px] border border-slate-400/[0.16] bg-[#131C26] px-3.5 text-[13.5px] font-medium text-[#F1F5F9] transition-colors hover:border-slate-400/35 hover:bg-[#192431] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>Download PNG</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCopyWhatsApp}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-[14px] border border-slate-400/[0.16] bg-[#131C26] px-3.5 text-[13.5px] font-medium text-[#F1F5F9] transition-colors hover:border-slate-400/35 hover:bg-[#192431] active:scale-[0.99] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {copiedText ? (
              <>
                <Check className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                <span className="text-[#34D399]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                <span className="sm:hidden">Copy Text</span>
                <span className="hidden sm:inline">Copy WhatsApp</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
