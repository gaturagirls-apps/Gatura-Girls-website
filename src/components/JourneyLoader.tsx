import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';

/**
 * Lightweight, fast opening route indicator shown once per session:
 * Thika -> Blue Post -> Gatanga -> Kirwara -> Gatura.
 * Completes in ~1.45s so parents opening 2027 admission links land quickly,
 * and skips entirely on subsequent loads in the same session.
 */

const STOPS = ['Thika', 'Blue Post', 'Gatanga', 'Kirwara', 'Gatura'];

const SEEN_KEY = 'gatura-journey-seen';
const ROUTE_DURATION_MS = 1450;
const HARD_CAP_MS = 3200;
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
  const skipRef = useRef(false);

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
    const start = performance.now();
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      setProgress(1);
      setPhase('leaving');
      leaveTimer = window.setTimeout(() => {
        document.documentElement.classList.remove('is-loading');
        setPhase('done');
      }, EXIT_MS);
    };

    const tick = (now: number) => {
      if (skipRef.current) {
        finish();
        return;
      }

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

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(holdTimer);
      window.clearTimeout(leaveTimer);
    };
  }, [shouldShow]);

  if (phase === 'done') return null;

  const activeIdx = Math.min(STOPS.length - 1, Math.floor(progress * (STOPS.length - 0.01)));
  const fillPct = Math.max(0, Math.min(100, progress * 100));

  return (
    <div
      className={`fixed inset-0 z-[200] flex items-center justify-center px-5 transition-opacity duration-300 ${
        phase === 'leaving' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 75% 55% at 50% 42%, rgba(68, 176, 124, 0.32), transparent 70%), linear-gradient(180deg, #164933 0%, #0d2c1e 100%)',
      }}
      aria-busy={phase === 'active'}
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-lg text-center space-y-6">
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
              className="absolute top-0 left-0 h-[3px] rounded-full bg-gradient-to-r from-[#d4a843] via-[#f6e5b4] to-[#ecce7c]"
              style={{ width: `${fillPct}%`, transition: 'width 90ms linear' }}
            />
            {/* Moving pin marker */}
            <div
              className="absolute -top-3.5 -translate-x-1/2 text-[#f6e5b4] drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
              style={{ left: `${fillPct}%`, transition: 'left 90ms linear' }}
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
            skipRef.current = true;
          }}
          className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/5 hover:bg-white/15 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80 hover:text-white transition-colors"
        >
          Skip
        </button>
      </div>
    </div>
  );
};
