import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  FileText,
  History,
  Play,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { BrandProfileModal } from './components/BrandProfileModal';
import { HistoryDrawer } from './components/HistoryDrawer';
import { IntroSplash } from './components/IntroSplash';
import { PrivateCalculator } from './components/PrivateCalculator';
import { QuoteCard } from './components/QuoteCard';
import { QuoteCardPreviewModal } from './components/QuoteCardPreviewModal';
import { QuotePreviewStudio } from './components/QuotePreviewStudio';
import { QuotoLogo } from './components/QuotoLogo';
import type {
  BrandProfile,
  CardThemeId,
  CurrencySymbol,
  QuoteDraft,
  SavedQuote,
} from './types/quoto';
import {
  CURRENCIES,
  CURRENCY_META,
  calculatePricing,
  formatMoney,
  formatWhatsAppQuote,
  slugifyOrderTitle,
} from './utils/pricing';
import {
  generateQuotePng,
  shareOrDownloadQuoteCard,
} from './utils/shareQuote';
import {
  EXAMPLE_BRAND_PROFILE,
  createEmptyDraft,
  createExampleDraft,
  deleteRecentQuote,
  loadActiveDraft,
  loadBrandProfile,
  loadRecentQuotes,
  saveActiveDraft,
  saveBrandProfile,
  saveRecentQuote,
} from './utils/storage';

type MobileTab = 'calculator' | 'preview';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const INTRO_SESSION_KEY = 'quoto_intro_seen';

function shouldShowIntroInitially(): boolean {
  if (typeof window === 'undefined') return true;
  const params = new URLSearchParams(window.location.search);
  if (params.get('intro') === '1') return true;
  try {
    return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

function detectIsIOSSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIOSDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1);
  const isSafari =
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|OPiOS|EdgiOS|Chrome|Android/i.test(ua);
  return isIOSDevice && isSafari;
}

export default function App() {
  const [brand, setBrand] = useState<BrandProfile>(() => loadBrandProfile());
  const [draft, setDraft] = useState<QuoteDraft>(() => loadActiveDraft());
  const [recentQuotes, setRecentQuotes] = useState<SavedQuote[]>(() =>
    loadRecentQuotes()
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>('calculator');
  const [isBrandOpen, setIsBrandOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(shouldShowIntroInitially);
  const [introRevealing, setIntroRevealing] = useState(false);
  const [introRunId, setIntroRunId] = useState(0);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandaloneApp, setIsStandaloneApp] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true
    );
  });
  const [isIOSSafari] = useState<boolean>(detectIsIOSSafari);
  const [isIOSInstallOpen, setIsIOSInstallOpen] = useState(false);

  const exportRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // Listen for native PWA install prompt & installed/standalone transitions
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standaloneQuery = window.matchMedia?.('(display-mode: standalone)');
    const syncStandalone = () => {
      const runningStandalone =
        Boolean(standaloneQuery?.matches) ||
        (window.navigator as unknown as { standalone?: boolean }).standalone ===
          true;
      setIsStandaloneApp(runningStandalone);
      if (runningStandalone) {
        setInstallPrompt(null);
      }
    };

    syncStandalone();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandaloneApp(true);
      setInstallPrompt(null);
      showToast('Quoto installed on your device');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    standaloneQuery?.addEventListener?.('change', syncStandalone);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      standaloneQuery?.removeEventListener?.('change', syncStandalone);
    };
  }, [showToast]);

  useEffect(() => {
    if (!isIOSInstallOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsIOSInstallOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isIOSInstallOpen]);

  // Persist brand profile and active draft automatically
  useEffect(() => {
    saveBrandProfile(brand);
  }, [brand]);

  useEffect(() => {
    saveActiveDraft(draft);
  }, [draft]);

  const pricing = useMemo(
    () =>
      calculatePricing({
        costs: draft.costs,
        profitMode: draft.profitMode,
        profitValue: draft.profitValue,
        smartRounding: draft.smartRounding,
        depositEnabled: draft.depositEnabled,
        depositPercent: draft.depositPercent,
        currency: brand.currency,
      }),
    [
      draft.costs,
      draft.profitMode,
      draft.profitValue,
      draft.smartRounding,
      draft.depositEnabled,
      draft.depositPercent,
      brand.currency,
    ]
  );

  const publicCardProps = useMemo(
    () => ({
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
    }),
    [brand, draft, pricing]
  );

  const exportFilename = useMemo(
    () => `quoto-${slugifyOrderTitle(draft.orderTitle)}.png`,
    [draft.orderTitle]
  );

  const persistCurrentToHistory = useCallback(
    (currentDraft: QuoteDraft, currentCurrency: CurrencySymbol, price: number) => {
      if (!currentDraft.orderTitle.trim() && price <= 0) return;
      const entry: SavedQuote = {
        id: currentDraft.id,
        savedAt: new Date().toISOString(),
        currency: currentCurrency,
        finalPrice: price,
        draft: currentDraft,
      };
      const updated = saveRecentQuote(entry);
      setRecentQuotes(updated);
    },
    []
  );

  const renderCardToPngDataUrl = useCallback(async (): Promise<string> => {
    const target = exportRef.current;
    if (!target) {
      throw new Error('Export target not ready');
    }
    return generateQuotePng(target);
  }, []);

  // Refresh the high-res preview image whenever the Preview Modal is open or theme/content changes
  useEffect(() => {
    if (!isPreviewModalOpen) return;
    let cancelled = false;

    const generate = async () => {
      setIsGeneratingPreview(true);
      try {
        // Allow React to paint the off-screen export card first
        await new Promise((resolve) => window.requestAnimationFrame(resolve));
        const dataUrl = await renderCardToPngDataUrl();
        if (!cancelled) {
          setPreviewImageUrl(dataUrl);
        }
      } catch {
        if (!cancelled) {
          setPreviewImageUrl(null);
        }
      } finally {
        if (!cancelled) {
          setIsGeneratingPreview(false);
        }
      }
    };

    generate();
    return () => {
      cancelled = true;
    };
  }, [isPreviewModalOpen, publicCardProps, renderCardToPngDataUrl]);

  const handleCurrencyChange = (currency: CurrencySymbol) => {
    setBrand((prev) => ({ ...prev, currency }));
  };

  const handleTryExample = () => {
    const exampleDraft = createExampleDraft();
    setDraft(exampleDraft);

    const hasCustomBrand = Boolean(
      brand.businessName.trim() ||
        brand.contactInfo.trim() ||
        brand.bankName.trim() ||
        brand.accountNumber.trim() ||
        brand.logoDataUrl
    );

    if (!hasCustomBrand) {
      setBrand({ ...EXAMPLE_BRAND_PROFILE });
    } else {
      setBrand((prev) => ({ ...prev, currency: '₦' }));
    }

    showToast('Loaded sample tailoring quote in ₦');
  };

  const handleResetDraft = () => {
    const fresh = createEmptyDraft();
    setDraft((prev) => ({
      ...prev,
      id: fresh.id,
      referenceCode: fresh.referenceCode,
      createdAt: fresh.createdAt,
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
    }));
    showToast('Ready for new quote');
  };

  const handleInstallApp = async () => {
    if (installPrompt) {
      try {
        await installPrompt.prompt();
        const { outcome } = await installPrompt.userChoice;
        if (outcome === 'accepted') {
          setIsStandaloneApp(true);
          setInstallPrompt(null);
        }
      } catch {
        // Ignore install dismissal or unsupported prompt errors
      }
      return;
    }

    if (isIOSSafari) {
      setIsIOSInstallOpen(true);
    }
  };

  const handleSelectTheme = (theme: CardThemeId) => {
    setDraft((prev) => ({ ...prev, theme }));
  };

  const handleShareCard = async () => {
    const target = exportRef.current;
    if (!target || isSharing || isExporting) return;

    setIsSharing(true);
    try {
      const result = await shareOrDownloadQuoteCard({
        element: target,
        orderTitle: draft.orderTitle,
        businessName: brand.businessName.trim() || undefined,
        customerName: draft.customerName.trim() || undefined,
        formattedTotal: formatMoney(pricing.finalPrice, brand.currency),
      });

      if (result.status === 'downloaded') {
        persistCurrentToHistory(draft, brand.currency, pricing.finalPrice);
        showToast('Quote card saved to your device');
      } else if (result.status === 'shared') {
        persistCurrentToHistory(draft, brand.currency, pricing.finalPrice);
        showToast('Quote card shared');
      }
      // If result.status === 'cancelled', exit silently without error or download
    } catch (err) {
      console.error('Quote share failed:', err);
      showToast('Could not export image. Please try again.');
    } finally {
      setIsSharing(false);
    }
  };

  const handleDownloadPng = async () => {
    if (isExporting || isSharing) return;

    setIsExporting(true);
    try {
      const dataUrl =
        isPreviewModalOpen && previewImageUrl && !isGeneratingPreview
          ? previewImageUrl
          : await renderCardToPngDataUrl();

      const link = document.createElement('a');
      link.download = exportFilename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      persistCurrentToHistory(draft, brand.currency, pricing.finalPrice);
      showToast(`Saved ${exportFilename}`);
    } catch {
      showToast('Could not generate PNG. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    const message = formatWhatsAppQuote({ brand, draft, pricing });

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(message);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopiedText(true);
      if (copiedTimerRef.current) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedText(false);
      }, 2200);

      persistCurrentToHistory(draft, brand.currency, pricing.finalPrice);
      showToast('Copied to clipboard');
    } catch {
      showToast('Clipboard access unavailable on this browser.');
    }
  };

  const handleLoadQuote = (entry: SavedQuote) => {
    setDraft(entry.draft);
    if (entry.currency !== brand.currency) {
      setBrand((prev) => ({ ...prev, currency: entry.currency }));
    }
    showToast(`Loaded ${entry.draft.referenceCode}`);
  };

  const handleDeleteQuote = (id: string) => {
    const next = deleteRecentQuote(id);
    setRecentQuotes(next);
  };

  const handleSaveBrand = (nextBrand: BrandProfile) => {
    setBrand(nextBrand);
    showToast('Brand profile saved');
  };

  const handleIntroRevealStart = useCallback(() => {
    setIntroRevealing(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors in private browsing
    }
    setIntroRevealing(true);
    setShowIntro(false);
  }, []);

  const handleReplayIntro = () => {
    setIntroRevealing(false);
    setIntroRunId((prev) => prev + 1);
    setShowIntro(true);
  };

  const workspaceVisible = !showIntro || introRevealing;

  return (
    <div className="min-h-dvh bg-[#06090D] text-[#F1F5F9]">
      {/* Cinematic Splash Intro renders first above everything with zero app flicker */}
      {showIntro && (
        <IntroSplash
          key={introRunId}
          onRevealStart={handleIntroRevealStart}
          onComplete={handleIntroComplete}
        />
      )}

      {/* Main App Workspace — hidden behind opaque void until final lift/fade (3050ms) or Skip */}
      <div
        className={`min-h-dvh bg-[#0B1117] transition-opacity duration-500 ${
          workspaceVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
      {/* Minimal Top Bar */}
      <header className="pt-safe sticky top-0 z-30 select-none border-b border-slate-400/[0.14] bg-[#0B1117]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-1.5 px-2.5 min-[390px]:gap-2 min-[390px]:px-4 sm:gap-4 sm:px-6">
          {/* Official Dual-Tone Q Mark + Crisp Wordmark */}
          <div className="flex shrink-0 items-center gap-1.5 min-[390px]:gap-2 sm:gap-2.5">
            <QuotoLogo size={36} className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
            <span
              className="text-[16.5px] font-bold leading-none tracking-[-0.03em] text-[#F1F5F9] whitespace-nowrap min-[390px]:text-[19px] sm:text-[21px]"
              aria-label="Quoto"
            >
              Quoto
            </span>
          </div>

          {/* One-Tap Currency Switcher */}
          <div
            className="flex shrink-0 items-center rounded-[10px] border border-slate-400/[0.14] bg-[#131C26] p-0.5"
            role="group"
            aria-label="Currency selector"
          >
            {CURRENCIES.map((symbol) => {
              const active = brand.currency === symbol;
              return (
                <button
                  key={symbol}
                  type="button"
                  onClick={() => handleCurrencyChange(symbol)}
                  aria-pressed={active}
                  title={CURRENCY_META[symbol].name}
                  className={`flex h-8 w-[22px] items-center justify-center rounded-[8px] text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] min-[390px]:w-7 min-[390px]:text-[13px] sm:w-9 sm:text-[13.5px] ${
                    active
                      ? 'bg-[#1D2A38] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {symbol}
                </button>
              );
            })}
          </div>

          {/* Utility Actions */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            {!isStandaloneApp && (Boolean(installPrompt) || isIOSSafari) && (
              <button
                type="button"
                onClick={handleInstallApp}
                title="Install Quoto app"
                aria-label="Install Quoto app"
                className="inline-flex h-10 w-[30px] items-center justify-center gap-1.5 rounded-[10px] border border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[13px] font-medium text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/20 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] min-[390px]:w-9 sm:w-auto sm:px-3"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleTryExample}
              title="Try a realistic example quote"
              aria-label="Try example quote"
              className="inline-flex h-10 w-[30px] items-center justify-center gap-1.5 rounded-[10px] border border-slate-400/[0.14] bg-[#131C26] text-[13px] font-medium text-[#F1F5F9] transition-colors hover:border-[#38BDF8]/40 hover:text-[#38BDF8] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] min-[390px]:w-9 sm:w-auto sm:px-3"
            >
              <FileText className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
              <span className="hidden sm:inline">Try Example</span>
            </button>

            <button
              type="button"
              onClick={() => setIsBrandOpen(true)}
              title="Brand Profile"
              aria-label="Open brand profile"
              className="inline-flex h-10 w-[30px] items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-medium text-[#94A3B8] transition-colors hover:bg-[#131C26] hover:text-[#F1F5F9] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] min-[390px]:w-9 sm:w-auto sm:px-3"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Brand Profile</span>
              <span className="hidden sm:inline md:hidden">Brand</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              title="Recent Quotes History"
              aria-label="Open recent quotes history"
              className="inline-flex h-10 w-[30px] items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-medium text-[#94A3B8] transition-colors hover:bg-[#131C26] hover:text-[#F1F5F9] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] min-[390px]:w-9 sm:w-auto sm:px-3"
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                History{recentQuotes.length > 0 ? ` (${recentQuotes.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={handleReplayIntro}
              title="Replay Intro"
              aria-label="Replay Intro"
              className="inline-flex h-10 w-[30px] items-center justify-center rounded-[10px] text-[#94A3B8] transition-colors hover:bg-[#131C26] hover:text-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] min-[390px]:w-9 sm:w-10"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Segmented Switcher (Calculator | Quote Card) */}
      <div className="mx-auto max-w-[1180px] px-4 pt-4 lg:hidden">
        <div
          className="grid grid-cols-2 gap-1 rounded-[12px] border border-slate-400/[0.14] bg-[#131C26] p-1"
          role="tablist"
          aria-label="Workspace view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'calculator'}
            onClick={() => setMobileTab('calculator')}
            className={`min-h-[42px] rounded-[9px] text-[13.5px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              mobileTab === 'calculator'
                ? 'bg-[#1D2A38] text-[#38BDF8]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Calculator
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'preview'}
            onClick={() => setMobileTab('preview')}
            className={`min-h-[42px] rounded-[9px] text-[13.5px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              mobileTab === 'preview'
                ? 'bg-[#1D2A38] text-[#38BDF8]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Quote Card
          </button>
        </div>
      </div>

      {/* Main Responsive 2-Column Workspace */}
      <main
        className={`mx-auto max-w-[1180px] px-4 pt-5 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_456px] lg:items-start lg:gap-10 lg:py-8 ${
          mobileTab === 'calculator' ? 'pb-mobile-calc lg:pb-12' : 'pb-12 lg:pb-12'
        }`}
      >
        {/* Left Column: Private Calculator */}
        <div
          className={
            mobileTab === 'calculator' ? 'block' : 'hidden lg:block'
          }
        >
          <PrivateCalculator
            draft={draft}
            currency={brand.currency}
            pricing={pricing}
            onUpdateDraft={setDraft}
            onResetDraft={handleResetDraft}
          />
        </div>

        {/* Right Column: Sticky Customer Quote Card Studio */}
        <aside
          className={`${
            mobileTab === 'preview' ? 'block' : 'hidden lg:block'
          } lg:sticky lg:top-[76px]`}
        >
          <QuotePreviewStudio
            brand={brand}
            draft={draft}
            pricing={pricing}
            isVisible={mobileTab === 'preview'}
            isSharing={isSharing}
            isExporting={isExporting}
            copiedText={copiedText}
            onSelectTheme={handleSelectTheme}
            onOpenPreviewModal={() => setIsPreviewModalOpen(true)}
            onShareCard={handleShareCard}
            onDownloadPng={handleDownloadPng}
            onCopyWhatsApp={handleCopyWhatsApp}
            onOpenBrandModal={() => setIsBrandOpen(true)}
          />
        </aside>
      </main>

      {/* Mobile Sticky Bottom Summary Bar (Calculator view only) */}
      {mobileTab === 'calculator' && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 select-none border-t border-slate-400/[0.16] bg-[#131C26]/95 px-4 pt-2.5 backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-[600px] items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-4 tabular-nums">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#94A3B8]">
                  Net Profit
                </div>
                <div className="truncate text-[15px] font-semibold text-[#34D399]">
                  {formatMoney(pricing.netProfit, brand.currency)}
                </div>
              </div>
              <div className="h-7 w-px shrink-0 bg-slate-400/[0.16]" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#94A3B8]">
                  Customer Price
                </div>
                <div className="truncate text-[16px] font-bold text-[#F1F5F9]">
                  {formatMoney(pricing.finalPrice, brand.currency)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileTab('preview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[12px] bg-[#38BDF8] px-4 text-[13.5px] font-semibold text-[#0B1117] transition-colors hover:bg-[#56C8FA] active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <span>Preview Card</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Always-mounted unscaled 420px export container (never inside display:none) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-[-9999px] top-0 z-[-1]"
      >
        <div ref={exportRef} className="inline-block">
          <QuoteCard {...publicCardProps} />
        </div>
      </div>

      {/* Full-Screen Preview Before Download Modal */}
      <QuoteCardPreviewModal
        isOpen={isPreviewModalOpen}
        cardProps={publicCardProps}
        filename={exportFilename}
        previewImageUrl={previewImageUrl}
        isGeneratingPreview={isGeneratingPreview}
        isSharing={isSharing}
        isExporting={isExporting}
        copiedText={copiedText}
        onSelectTheme={handleSelectTheme}
        onShareCard={handleShareCard}
        onDownloadPng={handleDownloadPng}
        onCopyWhatsApp={handleCopyWhatsApp}
        onClose={() => setIsPreviewModalOpen(false)}
      />

      {/* Brand Profile Slide-over / Bottom Sheet */}
      <BrandProfileModal
        isOpen={isBrandOpen}
        brand={brand}
        onClose={() => setIsBrandOpen(false)}
        onSave={handleSaveBrand}
      />

      {/* Recent Quotes History Drawer */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        quotes={recentQuotes}
        onClose={() => setIsHistoryOpen(false)}
        onLoadQuote={handleLoadQuote}
        onDeleteQuote={handleDeleteQuote}
      />

      {/* iPhone / iPad Safari Install Guide Modal */}
      {isIOSInstallOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setIsIOSInstallOpen(false)}
        >
          <div
            className="pb-safe w-full max-w-[380px] rounded-[20px] border border-slate-400/[0.16] bg-[#131C26] p-6 shadow-2xl shadow-black/60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <QuotoLogo size={40} className="h-10 w-10 shrink-0" />
                <div>
                  <h2
                    id="ios-install-title"
                    className="text-[16px] font-semibold tracking-[-0.01em] text-[#F1F5F9]"
                  >
                    Install Quoto
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#94A3B8]">
                    Add to your iPhone or iPad Home Screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsIOSInstallOpen(false)}
                aria-label="Close install instructions"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[#94A3B8] transition-colors hover:bg-[#1D2A38] hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            <ol className="mt-5 space-y-3.5 text-[14px] leading-relaxed text-[#CBD5E1]">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1D2A38] text-[12px] font-semibold text-[#38BDF8]">
                  1
                </span>
                <span>
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#F1F5F9]">
                    Share
                    <Share
                      className="inline h-3.5 w-3.5 text-[#38BDF8]"
                      aria-hidden="true"
                    />
                  </span>{' '}
                  icon at the bottom of Safari.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1D2A38] text-[12px] font-semibold text-[#34D399]">
                  2
                </span>
                <span>
                  Scroll down and tap{' '}
                  <strong className="font-semibold text-[#F1F5F9]">
                    &ldquo;Add to Home Screen&rdquo;
                  </strong>{' '}
                  to install Quoto with its dual-tone Q icon and full offline
                  support.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setIsIOSInstallOpen(false)}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-[12px] bg-[#1D2A38] px-4 text-[14px] font-semibold text-[#F1F5F9] transition-colors hover:bg-[#263647] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Subtle Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[68px] z-50 -translate-x-1/2"
        >
          <div className="flex items-center gap-2 rounded-[12px] border border-slate-400/[0.2] bg-[#192431] px-4 py-2.5 text-[13px] font-medium text-[#F1F5F9] shadow-lg shadow-black/40 whitespace-nowrap">
            <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
