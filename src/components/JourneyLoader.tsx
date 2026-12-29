import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';

/**
 * Clean, cloth-free opening route splash screen shown on every load and refresh:
 * Thika -> Blue Post -> Gatanga -> Kirwara -> Gatura.
 *
 * Includes an independent wall-clock timeout failsafe and instant Skip handler
 * so visitors on throttled background tabs, WhatsApp in-app browsers, or slow
 * mobile networks can never get stuck on the splash screen.
 */

const STOPS = ['Thika', 'Blue Post', 'Gatanga', 'Kirwara', 'Gatura'];

const ROUTE_DURATION_MS = 1450;
const HARD_CAP_MS = 2400;
const FORCE_EXIT_MS = 3200;
const EXIT_MS = 320;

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

    // Ironclad wall-clock failsafe independent of requestAnimationFrame
    forceTimer = window.setTimeout(finish, FORCE_EXIT_MS);

    const tick = (now: number) => {
      if (finished || unmounted) return;

      const elapsed = Math.max(0, now - start);
      const timeFrac = Math.min(elapsed / ROUTE_DURATION_MS, 1);
      const ready = pageIsReady() || elapsed >= HARD_CAP_MS;

      // Glide smoothly to 90% while loading, then snap through to Gatura once ready
      const next = ready ? timeFrac : Math.min(timeFrac, 0.9);
      setProgress(next);

      if (next >= 1 && ready) {
        holdTimer = window.setTimeout(finish, 180);
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    // If a tab is backgrounded/restored after the splash duration, clear immediately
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

  const activeIdx = Math.min(STOPS.length - 1, Math.floor(progress * (STOPS.length - 0.01)));
  const fillPct = Math.max(0, Math.min(100, progress * 100));

  return (
    <div
      className={`fixed inset-0 z-[200] flex items-center justify-center overflow-hidden px-5 bg-[radial-gradient(ellipse_75%_55%_at_50%_42%,rgba(46,138,97,0.32),transparent_70%),linear-gradient(180deg,#133d2b_0%,#09130f_100%)] transition-opacity duration-300 ${
        phase === 'leaving' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-busy={phase === 'active'}
      role="status"
      aria-live="polite"
    >
      <div className="relative w-full max-w-lg text-center space-y-6">
        <div className="space-y-3">
          <img
            src="/logo.png"
            alt="St. Teresa Gatura Girls Senior School"
            width={72}
            height={84}
            className="h-16 sm:h-20 w-auto mx-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
          />
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#ecce7c]">
              Gatanga Sub-County · Murang&apos;a
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              St. Teresa Gatura Girls
            </h1>
          </div>
        </div>

        {/* Sleek 5-stop route line */}
        <div className="pt-2 pb-1">
          <div className="relative mx-3 sm:mx-5">
            {/* Base track */}
            <div className="h-[3px] w-full rounded-full bg-white/15" />
            {/* Animated gold route line */}
            <div
              className="absolute top-0 left-0 h-[3px] rounded-full bg-gradient-to-r from-[#d4a843] via-[#f6e5b4] to-[#ecce7c] transition-[width] duration-100 ease-linear"
              style={{ width: `${fillPct}%` }}
            />
            {/* Moving pin marker */}
            <div
              className="absolute -top-3.5 -translate-x-1/2 text-[#f6e5b4] drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)] transition-[left] duration-100 ease-linear"
              style={{ left: `${fillPct}%` }}
              aria-hidden="true"
            >
              <MapPin className="w-4 h-4 fill-[#ecce7c] text-[#0d2c1e]" />
            </div>

            {/* Stop nodes & labels */}
            <div className="absolute -top-[4.5px] inset-x-0 flex justify-between">
              {STOPS.map((stop, idx) => {
                const reached = idx <= activeIdx;
                const current = idx === activeIdx;
                return (
                  <div key={stop} className="relative flex flex-col items-center">
                    <span
                      className={`h-3 w-3 rounded-full border-2 transition-all duration-200 ${
                        reached
                          ? 'bg-[#ecce7c] border-[#fff6d6] scale-110 shadow-[0_0_10px_rgba(236,206,124,0.65)]'
                          : 'bg-[#123c2a] border-[#ecce7c]/50'
                      }`}
                    />
                    <span
                      className={`mt-2.5 text-[10px] sm:text-xs font-semibold whitespace-nowrap transition-colors duration-200 ${
                        current
                          ? 'text-[#fff6d6]'
                          : reached
                          ? 'text-[#ecce7c]'
                          : 'text-white/45'
                      }`}
                    >
                      {stop}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-10 text-xs text-white/75">
            Via Blue Post &middot; TKN Travellers matatu from Thika Naivas
          </p>
        </div>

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
          className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/5 hover:bg-white/15 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80 hover:text-white transition-colors"
        >
          Skip
        </button>
      </div>
    </div>
  );
};
