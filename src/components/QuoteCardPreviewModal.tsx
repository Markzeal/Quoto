import React, { useEffect } from 'react';
import { Check, Copy, Download, Loader2, Share2, X } from 'lucide-react';
import type { CardThemeId } from '../types/quoto';
import { QuoteCard, type QuoteCardProps } from './QuoteCard';

interface QuoteCardPreviewModalProps {
  isOpen: boolean;
  cardProps: QuoteCardProps;
  filename: string;
  previewImageUrl: string | null;
  isGeneratingPreview: boolean;
  isSharing: boolean;
  isExporting: boolean;
  copiedText: boolean;
  onSelectTheme: (theme: CardThemeId) => void;
  onShareCard: () => void;
  onDownloadPng: () => void;
  onCopyWhatsApp: () => void;
  onClose: () => void;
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

export const QuoteCardPreviewModal: React.FC<QuoteCardPreviewModalProps> = ({
  isOpen,
  cardProps,
  filename,
  previewImageUrl,
  isGeneratingPreview,
  isSharing,
  isExporting,
  copiedText,
  onSelectTheme,
  onShareCard,
  onDownloadPng,
  onCopyWhatsApp,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-preview-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-[20px] border border-slate-400/[0.18] bg-[#131C26]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-400/[0.14] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="quote-preview-modal-title"
              className="text-[16px] font-semibold tracking-[-0.01em] text-[#F1F5F9]"
            >
              Preview Before Download
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-[#94A3B8]">
              {filename} · Customer-facing card only
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote card preview"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-[#94A3B8] transition-colors hover:bg-[#1D2A38] hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Theme Switcher inside Preview */}
        <div className="border-b border-slate-400/[0.12] bg-[#0E151D]/60 px-5 py-2.5">
          <div
            className="grid grid-cols-3 gap-1.5"
            role="radiogroup"
            aria-label="Preview theme"
          >
            {THEME_OPTIONS.map((option) => {
              const isSelected = cardProps.theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectTheme(option.id)}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-[9px] px-2 text-[12px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    isSelected
                      ? 'bg-[#1D2A38] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  <span
                    className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-slate-400/30"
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
        </div>

        {/* Scrollable Full Preview Stage */}
        <div className="flex flex-1 flex-col items-center justify-start overflow-y-auto bg-[#0B1117] px-4 py-6 sm:px-6">
          {isGeneratingPreview && !previewImageUrl ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2
                className="h-6 w-6 animate-spin text-[#38BDF8]"
                aria-hidden="true"
              />
              <p className="mt-3 text-[13px] text-[#94A3B8]">
                Preparing high-resolution preview...
              </p>
            </div>
          ) : previewImageUrl ? (
            <div className="relative w-full max-w-[420px]">
              <img
                src={previewImageUrl}
                alt={`Preview of ${cardProps.orderTitle || 'Customer Quote Card'}`}
                className={`block h-auto w-full rounded-[16px] shadow-2xl shadow-black/50 transition-opacity duration-150 ${
                  isGeneratingPreview ? 'opacity-65' : 'opacity-100'
                }`}
              />
              {isGeneratingPreview && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="flex items-center gap-2 rounded-[10px] bg-[#0B1117]/85 px-3 py-2 text-[12px] font-medium text-[#F1F5F9]">
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-[#38BDF8]"
                      aria-hidden="true"
                    />
                    <span>Updating preview...</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full max-w-[420px] overflow-x-auto">
              <QuoteCard {...cardProps} />
            </div>
          )}
        </div>

        {/* Sticky Modal Action Bar */}
        <div className="border-t border-slate-400/[0.14] bg-[#131C26] px-5 py-4 pb-safe">
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onShareCard}
              disabled={isSharing || isExporting || isGeneratingPreview}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#0B1117] transition hover:bg-[#7DD3FC] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>{isSharing ? 'Preparing...' : 'Share Card'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onDownloadPng}
                disabled={isExporting || isSharing || isGeneratingPreview}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-[13.5px] font-medium text-[#F1F5F9] transition-colors hover:border-slate-400/35 hover:bg-[#192431] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Downloading...</span>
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
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-[13.5px] font-medium text-[#F1F5F9] transition-colors hover:border-slate-400/35 hover:bg-[#192431] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                {copiedText ? (
                  <>
                    <Check className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                    <span className="text-[#34D399]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
