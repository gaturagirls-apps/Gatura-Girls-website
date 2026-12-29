import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play
} from 'lucide-react';

import { HeroSlide } from '../types';
import { INITIAL_HERO_SLIDES } from '../data/initialData';
import { WavySkirtBg } from './WavySkirtBg';

interface HeroProps {
  onExplorePrograms: () => void;
  slides?: HeroSlide[];
}

const CREDENTIALS = [
  '3 Approved CBC Pathways',
  '100% Transition Rate',
  'Christian Character'
];

const SLIDE_MS = 6000;

export const Hero: React.FC<HeroProps> = ({ onExplorePrograms, slides }) => {
  // Respect admin slides: if slides prop is passed, use it (even if empty array). Only fallback to initial if slides prop is undefined.
  const activeSlides = slides !== undefined ? slides : INITIAL_HERO_SLIDES;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (activeSlides.length > 0 && currentSlide >= activeSlides.length) {
      setCurrentSlide(0);
    }
  }, [activeSlides.length, currentSlide]);

  useEffect(() => {
    if (activeSlides.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % activeSlides.length);
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, [activeSlides.length, currentSlide, isPaused]);

  const nextSlide = () => {
    if (activeSlides.length > 0) {
      setCurrentSlide((prev) => (prev + 1) % activeSlides.length);
    }
  };

  const prevSlide = () => {
    if (activeSlides.length > 0) {
      setCurrentSlide((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
    }
  };

  const slide = activeSlides[currentSlide];
  const slideNumber = String(currentSlide + 1).padStart(2, '0');
  const totalSlides = String(activeSlides.length).padStart(2, '0');

  return (
    <section
      id="hero"
      className="skirt-bg relative isolate lg:min-h-[100svh] pt-28 sm:pt-36 lg:pt-40 pb-16 sm:pb-24 lg:pb-28 flex items-center overflow-hidden text-[#0b3828] dark:text-[#f6f2ea]"
    >
      {/* Full static wavy skirt cloth (automatically adapts to nocturnal pine plaid in dark mode) */}
      <WavySkirtBg phase={0.85} />

      {/* Feathered same-color light/dark veil behind the text — NO box, NO edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_115%_58%_at_50%_24%,rgba(241,240,232,0.92)_0%,rgba(241,240,232,0.80)_52%,rgba(241,240,232,0)_88%)] lg:bg-[radial-gradient(ellipse_62%_95%_at_26%_50%,rgba(241,240,232,0.93)_0%,rgba(241,240,232,0.78)_48%,rgba(241,240,232,0)_82%)] dark:bg-[radial-gradient(ellipse_115%_58%_at_50%_24%,rgba(9,19,15,0.88)_0%,rgba(9,19,15,0.72)_52%,rgba(9,19,15,0)_88%)] lg:dark:bg-[radial-gradient(ellipse_62%_95%_at_26%_50%,rgba(9,19,15,0.90)_0%,rgba(9,19,15,0.72)_48%,rgba(9,19,15,0)_82%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">

          {/* Left: open typography sitting directly on the cloth with ZERO container box */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 text-left">

            <div className="hero-rise hero-rise-1 inline-flex items-center gap-2.5 sm:gap-3 text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.22em] text-[#0f4a35] dark:text-gold-300">
              <span className="h-[2px] w-6 sm:w-8 bg-[#8a6410] dark:bg-gold-400 shrink-0" />
              <span>Catholic Diocese of Murang'a · Est. 1976</span>
            </div>

            <h1 className="hero-rise hero-rise-2 font-display text-[2.05rem] sm:text-5xl lg:text-[4.35rem] font-semibold leading-[1.08] sm:leading-[1.04] tracking-[-0.02em] text-[#0b3828] dark:text-[#f6f2ea] text-balance">
              Empowering young women for{' '}
              <em className="gold-shimmer font-medium italic">global</em> leadership.
            </h1>

            <p className="hero-rise hero-rise-3 text-[15px] sm:text-base lg:text-lg text-[#1b3a2d] dark:text-[#dcd7c9] font-normal max-w-xl leading-relaxed">
              Senior Secondary School offering the approved{' '}
              <strong className="text-[#0b3828] dark:text-white font-semibold">CBC Pathways (Grade 10–12)</strong>{' '}
              with modern STEM, Humanities, and Creative Arts facilities.
            </p>

            {/* Clean horizontal credential strip */}
            <ul className="hero-rise hero-rise-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] sm:text-[13px] font-semibold text-[#0f4a35] dark:text-gold-300/95">
              {CREDENTIALS.map((label, idx) => (
                <li key={label} className="inline-flex items-center gap-3">
                  {idx > 0 && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#8a6410] dark:bg-gold-400" />}
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            <div className="hero-rise hero-rise-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                onClick={onExplorePrograms}
                className="group inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-[#0f4a35] hover:bg-[#166246] dark:bg-gold-500 dark:hover:bg-gold-400 text-white dark:text-forest-950 font-semibold text-sm sm:text-[15px] shadow-lg shadow-[#0f4a35]/20 dark:shadow-black/35 transition-colors duration-300"
              >
                <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-gold-300 dark:text-forest-950 shrink-0" />
                <span>Explore CBC Pathways</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-gold-300 dark:text-forest-950 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
              </button>

              <a
                href="#contact"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#faf7f2]/85 hover:bg-white ring-1 ring-[#0f4a35]/30 text-[#0f4a35] dark:bg-white/10 dark:hover:bg-white/15 dark:ring-white/25 dark:text-white font-semibold text-sm sm:text-[15px] transition-colors duration-300"
              >
                <span>Contact Administration</span>
              </a>
            </div>
          </div>

          {/* Right: framed photo showcase resting cleanly on the cloth */}
          <div className="hero-arch-in lg:col-span-5 relative">
            <div className="relative mx-auto w-full max-w-md lg:max-w-lg">

              {/* Subtle offset backing card */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute inset-0 translate-x-3 translate-y-3 rotate-2 rounded-3xl bg-[#0f4a35]/20 dark:bg-gold-400/15 shadow-md"
              />

              {/* Main showcase card */}
              <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#faf7f2] dark:bg-[#0f241b] shadow-[0_24px_60px_-20px_rgba(15,74,53,0.38)] dark:shadow-[0_28px_64px_-20px_rgba(0,0,0,0.85)] ring-1 ring-[#0f4a35]/15 dark:ring-gold-400/25">

                {/* Clean, unobstructed photograph area */}
                <div className="relative aspect-[4/3] lg:aspect-[5/4] w-full overflow-hidden bg-[#163d2d] dark:bg-[#091510]">
                  {activeSlides.length > 0 ? (
                    <>
                      {activeSlides.map((s, i) => (
                        <img
                          key={s.id || `${s.image}-${i}`}
                          src={s.image}
                          alt={i === currentSlide ? s.title || 'St. Teresa Gatura Girls' : ''}
                          aria-hidden={i !== currentSlide}
                          loading={i === 0 ? 'eager' : 'lazy'}
                          fetchPriority={i === 0 ? 'high' : 'low'}
                          decoding={i === 0 ? 'sync' : 'async'}
                          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                            i === currentSlide ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      ))}

                      {/* Top corner tag & slide counter */}
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#0f4a35]/90 dark:bg-gold-500 backdrop-blur-sm px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300 dark:text-forest-950 shadow-md">
                          {slide?.tag || 'Senior School'}
                        </span>
                        {activeSlides.length > 1 && (
                          <span className="rounded-full bg-[#faf7f2]/92 dark:bg-[#091510]/85 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold tracking-wider text-[#0f4a35] dark:text-gold-300 tabular-nums shadow-sm dark:ring-1 dark:ring-white/15">
                            {slideNumber} / {totalSlides}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center space-y-3 text-white">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-500/20 text-gold-300">
                        <Award className="w-6 h-6" />
                      </div>
                      <h3 className="font-display text-lg font-semibold">St. Teresa Gatura Girls</h3>
                      <p className="max-w-xs text-xs text-white/85">
                        Empowering young women through academic excellence, moral integrity, and leadership.
                      </p>
                    </div>
                  )}
                </div>

                {/* Flush caption & playback bar below the image */}
                {activeSlides.length > 0 && (
                  <div className="p-4 sm:p-5 space-y-3 bg-[#faf7f2] dark:bg-[#0f241b]">
                    <div className="space-y-1 pr-2">
                      <p className="font-display text-base sm:text-lg font-semibold leading-snug text-[#0f4a35] dark:text-[#f6f2ea]">
                        {slide?.title || 'Life at St. Teresa Gatura'}
                      </p>
                      {slide?.subtitle && (
                        <p className="text-xs sm:text-[13px] text-[#3a5247] dark:text-[#c7c2b4] line-clamp-2 leading-relaxed">
                          {slide.subtitle}
                        </p>
                      )}
                    </div>

                    {activeSlides.length > 1 && (
                      <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#0f4a35]/10 dark:border-white/10">
                        <div className="flex items-center gap-1.5">
                          {activeSlides.map((_, idx) => (
                            <button
                              key={idx}
                              onClick={() => setCurrentSlide(idx)}
                              className={`h-1.5 rounded-full transition-all duration-300 ${
                                currentSlide === idx
                                  ? 'w-7 bg-[#0f4a35] dark:bg-gold-400'
                                  : 'w-2 bg-[#0f4a35]/20 hover:bg-[#0f4a35]/45 dark:bg-white/25 dark:hover:bg-white/55'
                              }`}
                              aria-label={`Go to photo ${idx + 1}`}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setIsPaused((prev) => !prev)}
                            className="p-2 rounded-full ring-1 ring-[#0f4a35]/20 text-[#0f4a35] hover:bg-[#0f4a35]/10 dark:ring-white/20 dark:text-white dark:hover:bg-white/10 transition-colors"
                            aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                            title={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                          >
                            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={prevSlide}
                            className="p-2 rounded-full ring-1 ring-[#0f4a35]/20 text-[#0f4a35] hover:bg-[#0f4a35] hover:text-white dark:ring-white/20 dark:text-white dark:hover:bg-gold-500 dark:hover:text-forest-950 transition-colors"
                            aria-label="Previous photo"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            onClick={nextSlide}
                            className="p-2 rounded-full ring-1 ring-[#0f4a35]/20 text-[#0f4a35] hover:bg-[#0f4a35] hover:text-white dark:ring-white/20 dark:text-white dark:hover:bg-gold-500 dark:hover:text-forest-950 transition-colors"
                            aria-label="Next photo"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Static 50 Years heritage seal */}
              <div className="hidden sm:flex absolute -top-6 -right-4 h-[4.75rem] w-[4.75rem] items-center justify-center rounded-full bg-[#0f4a35] dark:bg-[#0a1c14] shadow-xl ring-2 ring-gold-400">
                <div className="text-center leading-none">
                  <p className="font-display text-2xl font-semibold text-gold-300">50</p>
                  <p className="mt-0.5 text-[7.5px] font-bold uppercase tracking-[0.22em] text-white/90">
                    Years
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
