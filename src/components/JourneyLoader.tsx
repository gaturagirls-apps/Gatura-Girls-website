import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * Refined, modern, cloth-free opening splash screen shown on every load and refresh.
 * Features an architectural crest medallion with a smooth SVG progress ring,
 * subtle orbital hairline geometry, Fraunces editorial typography, and a quiet
 * 5-stop route readout (Thika -> Blue Post -> Gatanga -> Kirwara -> Gatura).
 *
 * Includes independent wall-clock timeout failsafes, visibility recovery, and
 * an instant Skip action so visitors never get stuck on slow networks or tabs.
 */

const STOPS = ['Thika', 'Blue Post', 'Gatanga', 'Kirwara', 'Gatura'];

const ROUTE_DURATION_MS = 1650;
const HARD_CAP_MS = 2500;
const FORCE_EXIT_MS = 3300;
const EXIT_MS = 420;

const RING_RADIUS = 62;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pageIsReady = () => {
  if (document.readyState !== 'complete') return false;
  if (document.fonts && document.fonts.status === 'loading') return false;
  return true;
};

type Phase = 'active' | 'leaving' | 'done';

export const JourneyLoader: React.FC = () => {
  // Always show on page load & refresh (skip only for reduced-motion preference)
  const [shouldShow] = useState(() => !prefersReducedMotion());

  const [phase, setPhase] = useState<Phase>(shouldShow ? 'active' : 'done');
  const [progress, setProgress] = useState(0);
  const finishRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    if (!shouldShow) return;
    document.documentElement.classList.add('is-loading');
    return () => document.documentElement.classList.remove('is-loading');
  }, [shouldShow]);

  useEffect(() => {
    if (!shouldShow) return;

    let raf = 0;
    let holdTimer = 0;
    let leaveTimer = 0;
    let forceTimer = 0;
    let unmounted = false;
    const start = performance.now();
    let finished = false;

    const unlockAndDone = () => {
      document.documentElement.classList.remove('is-loading');
      if (!unmounted) setPhase('done');
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(holdTimer);
      window.clearTimeout(forceTimer);
      document.documentElement.classList.remove('is-loading');
      if (unmounted) return;
      setProgress(1);
      setPhase('leaving');
      leaveTimer = window.setTimeout(unlockAndDone, EXIT_MS);
    };

    finishRef.current = finish;

    // Wall-clock failsafe independent of requestAnimationFrame
    forceTimer = window.setTimeout(finish, FORCE_EXIT_MS);

    const tick = (now: number) => {
      if (finished || unmounted) return;

      const elapsed = Math.max(0, now - start);
      const linear = Math.min(elapsed / ROUTE_DURATION_MS, 1);
      // Gentle ease-out curve so motion feels calm and intentional
      const eased = 1 - Math.pow(1 - linear, 2.2);
      const ready = pageIsReady() || elapsed >= HARD_CAP_MS;

      const next = ready ? eased : Math.min(eased, 0.9);
      setProgress(next);

      if (linear >= 1 && ready) {
        setProgress(1);
        holdTimer = window.setTimeout(finish, 220);
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden && performance.now() - start >= ROUTE_DURATION_MS) {
        finish();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    raf = requestAnimationFrame(tick);
    return () => {
      unmounted = true;
      finishRef.current = null;
      cancelAnimationFrame(raf);
      window.clearTimeout(holdTimer);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(forceTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      document.documentElement.classList.remove('is-loading');
    };
  }, [shouldShow]);

  if (phase === 'done') return null;

  const isLeaving = phase === 'leaving';
  const clamped = Math.max(0, Math.min(1, progress));
  const strokeOffset = RING_CIRCUMFERENCE * (1 - clamped);
  const activeIdx = Math.min(STOPS.length - 1, Math.floor(clamped * (STOPS.length - 0.001)));
  const percent = String(Math.round(clamped * 100)).padStart(2, '0');

  return (
    <div
      className={`fixed inset-0 z-[200] flex flex-col justify-between overflow-hidden bg-[#07140e] text-white transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isLeaving ? 'opacity-0 pointer-events-none scale-[1.015]' : 'opacity-100 scale-100'
      }`}
      aria-busy={phase === 'active'}
      role="status"
      aria-live="polite"
    >
      {/* Layered atmospheric lighting (zero cloth/plaid) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_48%_at_50%_46%,rgba(34,118,82,0.28)_0%,rgba(13,52,36,0.14)_45%,transparent_76%),linear-gradient(180deg,#0b2218_0%,#07140e_52%,#050d09_100%)]"
      />
      <div
        aria-hidden="true"
        className="splash-glow pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(220,176,74,0.14)_0%,transparent_66%)]"
      />

      {/* Subtle architectural concentric rings */}
      <svg
        aria-hidden="true"
        viewBox="0 0 800 800"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(92vw,760px)] h-[min(92vw,760px)] opacity-40"
      >
        <circle cx="400" cy="400" r="340" fill="none" stroke="rgba(236,206,124,0.09)" strokeWidth="0.75" />
        <g className="splash-orbit" style={{ transformOrigin: '400px 400px' }}>
          <circle
            cx="400"
            cy="400"
            r="268"
            fill="none"
            stroke="rgba(236,206,124,0.14)"
            strokeWidth="0.75"
            strokeDasharray="2 10"
          />
        </g>
        <g className="splash-orbit-rev" style={{ transformOrigin: '400px 400px' }}>
          <circle
            cx="400"
            cy="400"
            r="196"
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="0.75"
            strokeDasharray="80 420"
          />
        </g>
      </svg>

      {/* Top editorial metadata bar */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-6 sm:pt-8 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#e7d6a5]/75">
        <span>Est. 1976</span>
        <span className="hidden sm:inline text-white/45">Catholic Diocese of Murang&apos;a</span>
        <span>Gatanga · Kenya</span>
      </div>

      {/* Center hero lockup */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center -mt-4">
        {/* Precision crest medallion with smooth circular progress arc */}
        <div className="splash-rise relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40 mb-7">
          {/* Outer faint hairline halo */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-white/10 bg-white/[0.02] backdrop-blur-xs"
          />
          {/* SVG progress ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 140 140"
            className="absolute inset-0 w-full h-full -rotate-90"
          >
            <defs>
              <linearGradient id="splash-gold-arc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#c5942d" />
                <stop offset="55%" stopColor="#f3dfa4" />
                <stop offset="100%" stopColor="#d9aa43" />
              </linearGradient>
            </defs>
            <circle
              cx="70"
              cy="70"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="1.25"
            />
            <circle
              cx="70"
              cy="70"
              r={RING_RADIUS}
              fill="none"
              stroke="url(#splash-gold-arc)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeOffset}
            />
          </svg>
          {/* Inner subtle ring & school crest */}
          <div className="relative flex items-center justify-center w-24 h-24 sm:w-[6.75rem] sm:h-[6.75rem] rounded-full bg-[radial-gradient(circle_at_50%_38%,rgba(255,255,255,0.12),rgba(255,255,255,0.02)_72%)] ring-1 ring-white/12">
            <img
              src="/logo.png"
              alt="St. Teresa Gatura Girls Senior School crest"
              width={72}
              height={84}
              className="h-16 sm:h-[4.65rem] w-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
            />
          </div>
        </div>

        {/* Eyebrow with flanking hairlines */}
        <div
          className="splash-rise flex items-center gap-3 mb-3.5 text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.3em] text-[#ecce7c]/90"
          style={{ animationDelay: '70ms' }}
        >
          <span aria-hidden="true" className="h-px w-6 sm:w-8 bg-gradient-to-r from-transparent to-[#ecce7c]/70" />
          <span>Senior School</span>
          <span aria-hidden="true" className="h-px w-6 sm:w-8 bg-gradient-to-l from-transparent to-[#ecce7c]/70" />
        </div>

        {/* Display wordmark */}
        <h1
          className="splash-rise font-display text-[1.9rem] sm:text-4xl lg:text-[2.65rem] font-medium tracking-[-0.02em] leading-[1.1] text-[#f8f5ee]"
          style={{ animationDelay: '130ms' }}
        >
          St. Teresa Gatura Girls
        </h1>

        <p
          className="splash-rise mt-2.5 text-xs sm:text-[13px] font-light tracking-[0.06em] text-white/65"
          style={{ animationDelay: '190ms' }}
        >
          Invest in Knowledge · Faith, Discipline &amp; Excellence
        </p>

        {/* Minimal hairline route indicator */}
        <div
          className="splash-rise w-full max-w-md mt-10 space-y-3.5"
          style={{ animationDelay: '240ms' }}
        >
          <div className="relative h-px w-full bg-white/12 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#b88928] via-[#f6e4b2] to-[#dcb04a]"
              style={{ width: `${clamped * 100}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] sm:text-[11px] font-medium tracking-[0.14em] uppercase">
            {STOPS.map((stop, idx) => {
              const isCurrent = idx === activeIdx;
              const isReached = idx < activeIdx;
              return (
                <React.Fragment key={stop}>
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className={`h-[3px] w-[3px] rounded-full transition-colors duration-300 ${
                        idx <= activeIdx ? 'bg-[#ecce7c]' : 'bg-white/20'
                      }`}
                    />
                  )}
                  <span
                    className={`transition-colors duration-300 ${
                      isCurrent
                        ? 'text-[#fff6dc] font-semibold'
                        : isReached
                        ? 'text-[#ecce7c]/80'
                        : 'text-white/35'
                    }`}
                  >
                    {stop}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quiet bottom bar */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pb-6 sm:pb-8 text-[10.5px] text-white/60">
        <span className="font-mono tabular-nums tracking-[0.18em] text-[#ecce7c]/85">
          {percent}%
        </span>

        <button
          type="button"
          onClick={() => {
            if (finishRef.current) {
              finishRef.current();
            } else {
              document.documentElement.classList.remove('is-loading');
              setPhase('done');
            }
          }}
          className="group inline-flex items-center gap-1.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-white/75 hover:text-[#fff6dc] transition-colors"
        >
          <span>Enter</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
};
