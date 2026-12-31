import React, { useEffect } from 'react';
import { ArrowUpRight, Clock, Trash2, X } from 'lucide-react';
import type { SavedQuote } from '../types/quoto';
import { formatMoney, formatShortDate } from '../utils/pricing';

interface HistoryDrawerProps {
  isOpen: boolean;
  quotes: SavedQuote[];
  onClose: () => void;
  onLoadQuote: (quote: SavedQuote) => void;
  onDeleteQuote: (id: string) => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  quotes,
  onClose,
  onLoadQuote,
  onDeleteQuote,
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[20px] border-t border-slate-400/[0.16] bg-[#131C26] sm:h-full sm:max-h-full sm:max-w-[420px] sm:rounded-none sm:border-l sm:border-t-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-slate-500/40" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-400/[0.14] px-6 py-4">
          <div>
            <h2
              id="history-drawer-title"
              className="text-[17px] font-semibold tracking-[-0.01em] text-[#F1F5F9]"
            >
              Recent Quotes
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#94A3B8]">
              Last 5 exported or copied quotes stored on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recent quotes"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[#94A3B8] transition-colors hover:bg-[#1D2A38] hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 pb-safe">
          {quotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-slate-400/[0.14] bg-[#0E151D] text-[#64748B]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3.5 text-[14.5px] font-medium text-[#F1F5F9]">
                No saved quotes yet
              </p>
              <p className="mt-1 max-w-[260px] text-[13px] leading-relaxed text-[#94A3B8]">
                Download a Quote Card PNG or copy WhatsApp text to automatically
                save it here for one-tap reload.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-400/[0.12]">
              {quotes.map((entry) => {
                const title = entry.draft.orderTitle.trim() || 'Untitled Order';
                const customer = entry.draft.customerName.trim();
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onLoadQuote(entry);
                        onClose();
                      }}
                      className="group min-w-0 flex-1 rounded-[10px] p-1.5 text-left transition-colors hover:bg-[#192431] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[14.5px] font-semibold text-[#F1F5F9] group-hover:text-[#38BDF8]">
                          {title}
                        </span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#38BDF8]"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#94A3B8] tabular-nums">
                        <span className="font-semibold text-[#F1F5F9]">
                          {formatMoney(entry.finalPrice, entry.currency)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.draft.referenceCode}</span>
                        {customer && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{customer}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(entry.savedAt)}</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteQuote(entry.id)}
                      aria-label={`Delete ${title}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-[#64748B] transition-colors hover:bg-[#1D2A38] hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
