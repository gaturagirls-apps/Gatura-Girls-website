import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { WavySkirtBg } from './WavySkirtBg';

/**
 * Lightweight opening route indicator shown once per session:
 * Thika -> Blue Post -> Gatanga -> Kirwara -> Gatura.
 * Rests over the gently waving school uniform cloth.
 *
 * Includes an independent wall-clock timeout failsafe and instant Skip handler
 * so visitors on throttled background tabs, WhatsApp in-app browsers, or slow
 * mobile networks can never get stuck on the splash screen.
 */

const STOPS = ['Thika', 'Blue Post', 'Gatanga', 'Kirwara', 'Gatura'];

const SEEN_KEY = 'gatura-journey-seen';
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
  const [shouldShow] = useState(() => {
    if (prefersReducedMotion()) return false;
    try {
      return !sessionStorage.getItem(SEEN_KEY);
    } catch {
      return true;
    }
  });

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
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* private browsing: safe to ignore */
    }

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
      className={`skirt-bg fixed inset-0 z-[200] isolate flex items-center justify-center overflow-hidden px-5 transition-opacity duration-300 ${
        phase === 'leaving' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-busy={phase === 'active'}
      role="status"
      aria-live="polite"
    >
      {/* Slowly waving uniform cloth background */}
      <WavySkirtBg phase={0.85} animate speed={0.45} />

      {/* Feathered same-color ivory glow behind content — zero box, crisp readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_90%_72%_at_50%_50%,rgba(241,240,232,0.92)_0%,rgba(241,240,232,0.78)_46%,rgba(241,240,232,0.06)_85%)]"
      />

      <div className="relative w-full max-w-lg text-center space-y-6">
        <div className="space-y-3">
          <img
            src="/logo.png"
            alt="St. Teresa Gatura Girls Senior School"
            width={72}
            height={84}
            className="h-16 sm:h-20 w-auto mx-auto drop-shadow-[0_6px_14px_rgba(15,74,53,0.22)]"
          />
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#8a6410]">
              Gatanga Sub-County · Murang&apos;a
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0b3828] tracking-tight">
              St. Teresa Gatura Girls
            </h1>
          </div>
        </div>

        {/* Sleek 5-stop route line */}
        <div className="pt-2 pb-1">
          <div className="relative mx-3 sm:mx-5">
            {/* Base track */}
            <div className="h-[3px] w-full rounded-full bg-[#0f4a35]/20" />
            {/* Animated deep-green to gold route line */}
            <div
              className="absolute top-0 left-0 h-[3px] rounded-full bg-gradient-to-r from-[#0f4a35] via-[#1c6e50] to-[#b88a22]"
              style={{ width: `${fillPct}%`, transition: 'width 90ms linear' }}
            />
            {/* Moving pin marker */}
            <div
              className="absolute -top-3.5 -translate-x-1/2 drop-shadow-[0_2px_4px_rgba(15,74,53,0.25)]"
              style={{ left: `${fillPct}%`, transition: 'left 90ms linear' }}
              aria-hidden="true"
            >
              <MapPin className="w-4 h-4 fill-[#b88a22] text-[#0b3828]" />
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
                          ? 'bg-[#0f4a35] border-[#f1f0e8] scale-110 ring-2 ring-[#b88a22]/60'
                          : 'bg-[#f1f0e8] border-[#0f4a35]/40'
                      }`}
                    />
                    <span
                      className={`mt-2.5 text-[10px] sm:text-xs whitespace-nowrap transition-colors duration-200 ${
                        current
                          ? 'font-bold text-[#0b3828]'
                          : reached
                          ? 'font-semibold text-[#1c6e50]'
                          : 'font-medium text-[#0f4a35]/50'
                      }`}
                    >
                      {stop}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-10 text-xs font-medium text-[#1f3d30]">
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
          className="inline-flex items-center justify-center rounded-full border border-[#0f4a35]/30 bg-[#faf7f2]/85 hover:bg-[#0f4a35] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0f4a35] hover:text-white transition-colors"
        >
          Skip
        </button>
      </div>
    </div>
  );
};
