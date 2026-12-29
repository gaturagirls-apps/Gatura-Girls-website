import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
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
  'STEM & Social Sciences Pathways',
  '100% Transition Rate',
  'Christian Character & Discipline'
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
      className="skirt-bg relative isolate lg:min-h-[100svh] pt-28 sm:pt-36 lg:pt-40 pb-14 sm:pb-24 lg:pb-32 flex items-center overflow-hidden text-white"
    >
      <WavySkirtBg phase={0.85} />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-10 items-center">

          {/* Left: message panel (compact on mobile, stately on desktop) */}
          <div className="lg:col-span-7 bg-[#0f4a35] rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 shadow-2xl space-y-4 sm:space-y-6 lg:space-y-7 text-left">

            <div className="hero-rise hero-rise-1 inline-flex items-center gap-2.5 sm:gap-3 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] sm:tracking-[0.24em] text-gold-300">
              <span className="h-px w-5 sm:w-8 bg-gold-400 shrink-0" />
              <span>Catholic Diocese of Murang'a · Est. 1976</span>
            </div>

            <h1 className="hero-rise hero-rise-2 font-display text-[1.75rem] sm:text-5xl lg:text-[4rem] font-semibold leading-[1.12] sm:leading-[1.05] tracking-[-0.02em] text-balance">
              Empowering young women for{' '}
              <em className="gold-shimmer gold-shimmer-dark font-medium italic">global</em> leadership.
            </h1>

            <p className="hero-rise hero-rise-3 text-[14px] sm:text-base lg:text-lg text-white/90 font-light max-w-xl leading-relaxed">
              A Senior Secondary School offering the approved{' '}
              <strong className="text-white font-semibold">Competency-Based Curriculum (CBC)</strong>{' '}
              Senior Secondary Pathways, Grade 10–12, with state-of-the-art STEM, Humanities, and
              Creative Arts facilities.
            </p>

            <ul className="hero-rise hero-rise-4 grid grid-cols-1 sm:flex sm:flex-wrap gap-x-6 gap-y-2 sm:gap-y-2.5">
              {CREDENTIALS.map((label) => (
                <li key={label} className="flex items-center gap-2 text-[13px] sm:text-sm font-medium text-white/90">
                  <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            <div className="hero-rise hero-rise-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3.5 pt-1 sm:pt-2">
              <button
                onClick={onExplorePrograms}
                className="group inline-flex items-center justify-center gap-2.5 px-5 py-3 sm:px-7 sm:py-3.5 rounded-full bg-gold-500 hover:bg-gold-400 text-forest-950 font-semibold text-sm sm:text-[15px] shadow-xl shadow-gold-500/20 transition-colors duration-300"
              >
                <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>Explore CBC Pathways</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
              </button>

              <a
                href="#contact"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 sm:px-7 sm:py-3.5 rounded-full border border-white/25 hover:border-gold-400 hover:bg-white/5 text-white font-medium text-sm sm:text-[15px] transition-colors duration-300"
              >
                <span>Contact School Administration</span>
              </a>
            </div>
          </div>

          {/* Right: framed editorial photo showcase */}
          <div className="hero-arch-in lg:col-span-5 relative">
            <div className="relative mx-auto w-full max-w-md lg:max-w-lg">

              {/* Subtle stacked print mat behind the showcase card */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute inset-0 translate-x-3 translate-y-3 rotate-2 rounded-3xl bg-[#f1f0e8]/90 shadow-lg ring-1 ring-forest-950/15"
              />

              {/* Main showcase card */}
              <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#0f4a35] shadow-2xl ring-1 ring-gold-400/35">

                {/* Clean, unobstructed photograph area */}
                <div className="relative aspect-[4/3] lg:aspect-[5/4] w-full overflow-hidden bg-forest-950">
                  {activeSlides.length > 0 ? (
                    <>
                      {activeSlides.map((s, i) => (
                        <img
                          key={s.id || `${s.image}-${i}`}
                          src={s.image}
                          alt={i === currentSlide ? s.title || 'St. Teresa Gatura Girls' : ''}
                          aria-hidden={i !== currentSlide}
                          loading={i === 0 ? 'eager' : 'lazy'}
                          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                            i === currentSlide ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      ))}

                      {/* Top corner tag & slide counter */}
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-gold-500 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-forest-950 shadow-md">
                          {slide?.tag || 'Senior School'}
                        </span>
                        {activeSlides.length > 1 && (
                          <span className="rounded-full bg-[#0f4a35]/85 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold tracking-wider text-gold-300 tabular-nums ring-1 ring-white/15">
                            {slideNumber} / {totalSlides}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center space-y-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-500/15 text-gold-300">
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
                  <div className="p-4 sm:p-5 space-y-3.5 bg-[#0f4a35]">
                    <div className="space-y-1 pr-2">
                      <p className="font-display text-base sm:text-lg font-semibold leading-snug text-white">
                        {slide?.title || 'Life at St. Teresa Gatura'}
                      </p>
                      {slide?.subtitle && (
                        <p className="text-xs sm:text-[13px] text-white/80 line-clamp-2 leading-relaxed">
                          {slide.subtitle}
                        </p>
                      )}
                    </div>

                    {activeSlides.length > 1 && (
                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                        <div className="flex items-center gap-1.5">
                          {activeSlides.map((_, idx) => (
                            <button
                              key={idx}
                              onClick={() => setCurrentSlide(idx)}
                              className={`h-1.5 rounded-full transition-all duration-300 ${
                                currentSlide === idx
                                  ? 'w-7 bg-gold-400'
                                  : 'w-2 bg-white/30 hover:bg-white/60'
                              }`}
                              aria-label={`Go to photo ${idx + 1}`}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setIsPaused((prev) => !prev)}
                            className="p-2 rounded-full border border-white/20 text-white/90 hover:bg-white/10 hover:text-white transition-colors"
                            aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                            title={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                          >
                            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={prevSlide}
                            className="p-2 rounded-full border border-white/20 text-white hover:bg-gold-500 hover:border-gold-500 hover:text-forest-950 transition-colors"
                            aria-label="Previous photo"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            onClick={nextSlide}
                            className="p-2 rounded-full border border-white/20 text-white hover:bg-gold-500 hover:border-gold-500 hover:text-forest-950 transition-colors"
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
              <div className="hidden sm:flex absolute -top-6 -right-4 h-[4.75rem] w-[4.75rem] items-center justify-center rounded-full bg-[#0f4a35] shadow-xl ring-2 ring-gold-400/70">
                <div className="text-center leading-none">
                  <p className="font-display text-2xl font-semibold text-gold-300">50</p>
                  <p className="mt-0.5 text-[7.5px] font-bold uppercase tracking-[0.22em] text-white/85">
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
