import React, { useEffect, useRef, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import type { BrandProfile, CurrencySymbol } from '../types/quoto';
import { CURRENCIES, CURRENCY_META, getBrandInitials } from '../utils/pricing';
import { compressBrandLogo } from '../utils/storage';

interface BrandProfileModalProps {
  isOpen: boolean;
  brand: BrandProfile;
  onClose: () => void;
  onSave: (next: BrandProfile) => void;
}

export const BrandProfileModal: React.FC<BrandProfileModalProps> = ({
  isOpen,
  brand,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<BrandProfile>(brand);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(brand);
      setLogoError(null);
    }
  }, [isOpen, brand]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    setIsProcessingLogo(true);
    try {
      const dataUrl = await compressBrandLogo(file);
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Unable to process this image.'
      );
    } finally {
      setIsProcessingLogo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  const handleCurrencySelect = (currency: CurrencySymbol) => {
    setForm((prev) => ({ ...prev, currency }));
  };

  const initials = getBrandInitials(form.businessName || 'Your Studio');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-profile-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[20px] border-t border-slate-400/[0.16] bg-[#131C26] sm:h-full sm:max-h-full sm:max-w-[440px] sm:rounded-none sm:border-l sm:border-t-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab affordance */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-slate-500/40" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-400/[0.14] px-6 py-4">
          <div>
            <h2
              id="brand-profile-title"
              className="text-[17px] font-semibold tracking-[-0.01em] text-[#F1F5F9]"
            >
              Brand Profile
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#94A3B8]">
              Shown on every exported Customer Quote Card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close brand profile"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] text-[#94A3B8] transition-colors hover:bg-[#1D2A38] hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form
          id="brand-profile-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
        >
          {/* Logo Upload */}
          <div>
            <label className="mb-2 block text-[13px] font-medium text-[#94A3B8]">
              Brand Logo (Optional)
            </label>
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D]">
                {form.logoDataUrl ? (
                  <img
                    src={form.logoDataUrl}
                    alt="Uploaded brand logo preview"
                    referrerPolicy="no-referrer"
                    className="max-h-11 max-w-11 object-contain"
                  />
                ) : (
                  <span className="font-serif text-[17px] font-semibold text-[#94A3B8]">
                    {initials}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isProcessingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-[13px] font-medium text-[#F1F5F9] transition-colors hover:border-slate-400/35 hover:bg-[#192431] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>
                    {isProcessingLogo
                      ? 'Optimizing...'
                      : form.logoDataUrl
                        ? 'Replace Logo'
                        : 'Upload Logo'}
                  </span>
                </button>

                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, logoDataUrl: null }))
                    }
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-[#94A3B8] transition-colors hover:bg-[#1D2A38] hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1.5 text-[12px] text-[#64748B]">
              Automatically resized to max 200px wide for instant local storage.
            </p>
            {logoError && (
              <p className="mt-1.5 text-[12.5px] text-rose-400">{logoError}</p>
            )}
          </div>

          {/* Business Name */}
          <div>
            <label
              htmlFor="brand-business-name"
              className="mb-1.5 block text-[13px] font-medium text-[#94A3B8]"
            >
              Business Name
            </label>
            <input
              id="brand-business-name"
              type="text"
              value={form.businessName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, businessName: e.target.value }))
              }
              placeholder="e.g., Atelier Kemi"
              className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[15px]"
            />
          </div>

          {/* Default Currency */}
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-[#94A3B8]">
              Default Currency
            </div>
            <div className="grid grid-cols-4 gap-1.5 rounded-[12px] bg-[#0E151D] p-1">
              {CURRENCIES.map((symbol) => {
                const active = form.currency === symbol;
                return (
                  <button
                    key={symbol}
                    type="button"
                    onClick={() => handleCurrencySelect(symbol)}
                    title={CURRENCY_META[symbol].name}
                    className={`min-h-[40px] rounded-[9px] text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                      active
                        ? 'bg-[#1D2A38] text-[#38BDF8]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {symbol}{' '}
                    <span className="text-[11px] font-normal opacity-75">
                      {CURRENCY_META[symbol].code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Contact / WhatsApp */}
          <div>
            <label
              htmlFor="brand-contact"
              className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-[#94A3B8]"
            >
              <span>WhatsApp / Contact Info</span>
              <span className="text-[12px] font-normal text-[#64748B]">Optional</span>
            </label>
            <input
              id="brand-contact"
              type="text"
              value={form.contactInfo}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, contactInfo: e.target.value }))
              }
              placeholder="e.g., WhatsApp: +234 809 555 0148 · @atelierkemi"
              className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[14.5px]"
            />
          </div>

          <div className="h-px bg-slate-400/[0.12]" />

          {/* Optional Payment Details */}
          <div className="space-y-3.5">
            <div>
              <h3 className="text-[14px] font-semibold text-[#F1F5F9]">
                Payment Details
              </h3>
              <p className="mt-0.5 text-[12px] text-[#94A3B8]">
                Optional transfer info printed cleanly in the quote footer.
              </p>
            </div>

            <div>
              <label
                htmlFor="brand-bank-name"
                className="mb-1.5 block text-[13px] font-medium text-[#94A3B8]"
              >
                Bank Name
              </label>
              <input
                id="brand-bank-name"
                type="text"
                value={form.bankName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, bankName: e.target.value }))
                }
                placeholder="e.g., GTBank"
                className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[14.5px]"
              />
            </div>

            <div>
              <label
                htmlFor="brand-account-number"
                className="mb-1.5 block text-[13px] font-medium text-[#94A3B8]"
              >
                Account Number
              </label>
              <input
                id="brand-account-number"
                type="text"
                inputMode="numeric"
                value={form.accountNumber}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, accountNumber: e.target.value }))
                }
                placeholder="e.g., 0124 889 402"
                className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] tabular-nums transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[14.5px]"
              />
            </div>

            <div>
              <label
                htmlFor="brand-account-name"
                className="mb-1.5 block text-[13px] font-medium text-[#94A3B8]"
              >
                Account Name
              </label>
              <input
                id="brand-account-name"
                type="text"
                value={form.accountName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, accountName: e.target.value }))
                }
                placeholder="e.g., Atelier Kemi Studio"
                className="h-11 w-full rounded-[12px] border border-slate-400/[0.16] bg-[#0E151D] px-3.5 text-base text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 sm:text-[14.5px]"
              />
            </div>
          </div>
        </form>

        {/* Pinned Footer Actions */}
        <div className="flex items-center gap-3 border-t border-slate-400/[0.14] bg-[#131C26] px-6 py-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-[12px] border border-slate-400/[0.16] px-4 text-[14px] font-medium text-[#94A3B8] transition-colors hover:bg-[#192431] hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="brand-profile-form"
            className="min-h-[46px] flex-[1.5] rounded-[12px] bg-[#38BDF8] px-4 text-[14px] font-semibold text-[#0B1117] transition-colors hover:bg-[#56C8FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            Save Brand Profile
          </button>
        </div>
      </div>
    </div>
  );
};
