import React, { useEffect, useId, useRef, useState } from 'react';
import { QuotoLogo } from './QuotoLogo';

interface IntroSplashProps {
  onComplete: () => void;
  onRevealStart?: () => void;
}

const REVEAL_START_MS = 3900;
const PASS_THROUGH_MS = 4550;
const TOTAL_DURATION_MS = 4800;

export const IntroSplash: React.FC<IntroSplashProps> = ({
  onComplete,
  onRevealStart,
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const mainGradId = `quoto-intro-grad-${safeId}`;
  const ringGradId = `quoto-intro-ring-grad-${safeId}`;
  const sheenGradId = `quoto-intro-sheen-grad-${safeId}`;
  const badgeClipId = `quoto-intro-badge-clip-${safeId}`;

  const completedRef = useRef(false);
  const revealTriggeredRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onRevealStartRef = useRef(onRevealStart);

  const [prefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [reducedFadingOut, setReducedFadingOut] = useState(false);
  const [isDissolving, setIsDissolving] = useState(false);
  const [passThrough, setPassThrough] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onRevealStartRef.current = onRevealStart;
  }, [onComplete, onRevealStart]);

  const triggerReveal = () => {
    if (revealTriggeredRef.current) return;
    revealTriggeredRef.current = true;
    setIsDissolving(true);
    onRevealStartRef.current?.();
  };

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    triggerReveal();
    onCompleteRef.current();
  };

  useEffect(() => {
    if (prefersReducedMotion) {
      const fadeTimer = window.setTimeout(() => {
        triggerReveal();
        setReducedFadingOut(true);
      }, 60);
      const doneTimer = window.setTimeout(() => {
        finishIntro();
      }, 300);

      return () => {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(doneTimer);
      };
    }

    const revealTimer = window.setTimeout(() => {
      triggerReveal();
    }, REVEAL_START_MS);

    const passThroughTimer = window.setTimeout(() => {
      setPassThrough(true);
    }, PASS_THROUGH_MS);

    const doneTimer = window.setTimeout(() => {
      finishIntro();
    }, TOTAL_DURATION_MS);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(passThroughTimer);
      window.clearTimeout(doneTimer);
    };
  }, [prefersReducedMotion]);

  const handleSkip = () => {
    finishIntro();
  };

  if (prefersReducedMotion) {
    return (
      <div
        role="presentation"
        aria-label="Quoto loading intro"
        className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#06090D] transition-opacity duration-200 ${
          reducedFadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-4 sm:gap-5">
          <QuotoLogo size={84} className="h-[84px] w-[84px] shrink-0" />
          <div className="flex flex-col">
            <span className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#F1F5F9] sm:text-[42px]">
              Quoto
            </span>
            <span className="mt-2 text-[11.5px] font-medium tracking-[0.03em] text-[#94A3B8] whitespace-nowrap sm:text-[12.5px]">
              Private Pricing · Instant Quotes
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="presentation"
      aria-label="Quoto intro animation"
      className={`quoto-splash-overlay [animation-duration:900ms]! [animation-delay:3900ms]! fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#06090D] select-none ${
        passThrough ? 'pointer-events-none' : ''
      }`}
    >
      {/* Beat 4 wrapper: gentle upward lift (-10px) + opacity fade from 3900ms to 4800ms */}
      <div className="quoto-splash-lift [animation-duration:900ms]! [animation-delay:3900ms]! flex items-center justify-center px-5">
        {/* Beat 3 wrapper: starts with 84px Q badge dead-center, glides left from 2150ms to 2900ms */}
        <div className="quoto-splash-lockup [animation-duration:750ms]! [animation-delay:2150ms]! flex items-center gap-4 sm:gap-5">
          {/* Official 84px x 84px Q Badge + Soft Ambient Radial Glow */}
          <div className="relative h-[84px] w-[84px] shrink-0">
            <div
              aria-hidden="true"
              className="quoto-splash-glow [animation-duration:950ms]! [animation-delay:100ms]! pointer-events-none absolute -inset-12 rounded-full bg-[radial-gradient(circle_at_35%_35%,rgba(56,189,248,0.10)_0%,rgba(52,211,153,0.08)_44%,rgba(6,9,13,0)_72%)] blur-2xl"
            />

            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={84}
              height={84}
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              className="quoto-splash-badge [animation-duration:750ms]! [animation-delay:0ms]! relative h-[84px] w-[84px] drop-shadow-[0_14px_34px_rgba(0,0,0,0.48)]"
            >
              <defs>
                {/* Official diagonal sky-blue to emerald gradient */}
                <linearGradient
                  id={mainGradId}
                  x1="10"
                  y1="10"
                  x2="54"
                  y2="54"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>

                {/* Counter-rotated gradient so the -135deg Q ring keeps identical sky-blue -> emerald orientation */}
                <linearGradient
                  id={ringGradId}
                  x1="10"
                  y1="10"
                  x2="54"
                  y2="54"
                  gradientUnits="userSpaceOnUse"
                  gradientTransform="rotate(135 31 30)"
                >
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>

                {/* Restrained cool-white diagonal sheen (peak opacity 0.32) */}
                <linearGradient
                  id={sheenGradId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0" />
                  <stop offset="48%" stopColor="#F8FAFC" stopOpacity="0.32" />
                  <stop offset="56%" stopColor="#E0F2FE" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0" />
                </linearGradient>

                {/* Strictly clips the specular sheen inside the rounded Q badge */}
                <clipPath id={badgeClipId}>
                  <rect width="64" height="64" rx="16" />
                </clipPath>
              </defs>

              {/* Beat 1 (0ms-750ms): Outer dark slate rounded badge + subtle dual-tone rim */}
              <rect width="64" height="64" rx="16" fill="#0B1117" />
              <rect
                x="1.5"
                y="1.5"
                width="61"
                height="61"
                rx="14.5"
                stroke={`url(#${mainGradId})`}
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />

              {/* Beat 2A (750ms-1800ms): Precision Q ring stroke draw from top-left clockwise */}
              <circle
                cx="31"
                cy="30"
                r="14"
                stroke={`url(#${ringGradId})`}
                strokeWidth="5.5"
                transform="rotate(-135 31 30)"
                className="quoto-splash-q-ring [animation-duration:1050ms]! [animation-delay:750ms]!"
              />

              {/* Beat 2B (1650ms-2150ms): Diagonal Q tail stroke draw */}
              <path
                d="M38 37L48 47"
                stroke={`url(#${mainGradId})`}
                strokeWidth="5.5"
                strokeLinecap="round"
                className="quoto-splash-q-tail [animation-duration:500ms]! [animation-delay:1650ms]!"
              />

              {/* Beat 3 (2500ms-3600ms): Single restrained diagonal light sheen masked to badge */}
              <g clipPath={`url(#${badgeClipId})`}>
                <g className="quoto-splash-sheen [animation-duration:1100ms]! [animation-delay:2500ms]!">
                  <rect
                    x="-18"
                    y="-22"
                    width="36"
                    height="108"
                    transform="rotate(24 0 32)"
                    fill={`url(#${sheenGradId})`}
                  />
                </g>
              </g>
            </svg>
          </div>

          {/* Beat 3: Masked Wordmark (2150ms-2900ms) + Subtle Caption Reveal (2350ms-3050ms) */}
          <div className="w-[200px] overflow-hidden sm:w-[228px]">
            <div className="quoto-splash-wordmark [animation-duration:750ms]! [animation-delay:2150ms]! text-[36px] font-bold leading-none tracking-[-0.03em] text-[#F1F5F9] sm:text-[42px]">
              Quoto
            </div>
            <div className="quoto-splash-caption [animation-duration:700ms]! [animation-delay:2350ms]! mt-2 text-[11.5px] font-medium tracking-[0.025em] text-[#94A3B8] whitespace-nowrap sm:text-[12.5px] sm:tracking-[0.03em]">
              Private Pricing · Instant Quotes
            </div>
          </div>
        </div>
      </div>

      {/* Subtle bottom-right Skip button */}
      {!isDissolving && (
        <button
          type="button"
          onClick={handleSkip}
          className="fixed bottom-6 right-6 z-10 inline-flex min-h-[40px] items-center rounded-[10px] border border-slate-400/[0.14] bg-[#0B1117]/80 px-3.5 text-[12.5px] font-medium text-[#94A3B8] backdrop-blur-sm transition-colors hover:border-[#38BDF8]/40 hover:text-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          Skip
        </button>
      )}
    </div>
  );
};
