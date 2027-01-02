import React from 'react';
import {
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  ArrowUp
} from 'lucide-react';
import { WavySkirtBg } from './WavySkirtBg';
import { LegalTab } from './LegalModal';

interface FooterProps {
  onOpenAdmin: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
}

const QUICK_LINKS = [
  { href: '#hero', label: 'Home & Highlights' },
  { href: '#about', label: 'CBC Senior Pathways & Combinations' },
  { href: '#location', label: 'Location, Map & Live Weather' },
  { href: '#gallery', label: 'Campus Photo Gallery' },
  { href: '#news', label: 'News Noticeboard & Career Vacancies' },
  { href: '#contact', label: 'Contact Administration' },
];

export const Footer: React.FC<FooterProps> = ({ onOpenAdmin, onOpenLegal }) => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="skirt-bg relative isolate overflow-hidden border-t-2 border-gold-400/60 dark:border-gold-500/30 text-white">
      {/* Full static wavy skirt cloth background */}
      <WavySkirtBg phase={2.1} />

      {/* Rich translucent school-green tint so the plaid stays clearly visible with zero container box */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#0d4230]/72 dark:bg-[#06150f]/82"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-16 pb-10 space-y-10 sm:space-y-12">

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12">

          {/* School identity */}
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-4">
              <img
                src="/logo.png"
                alt="St. Teresa Gatura Girls Senior School logo"
                width={360}
                height={420}
                loading="lazy"
                className="h-16 sm:h-20 w-auto shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.4)]"
              />
              <div className="min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight leading-tight text-white">
                  St. Teresa Gatura Girls
                </h3>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300">
                  Senior School · Invest in Knowledge
                </p>
              </div>
            </div>

            <p className="max-w-md text-sm font-normal leading-relaxed text-white/90">
              Empowering young women through academic excellence, moral integrity, Christian faith, and holistic talent development in Gatanga Sub-County, Murang'a County, Kenya.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#contact"
                className="rounded-full bg-gold-500 px-5 py-2.5 text-xs font-bold text-forest-950 shadow-lg shadow-black/25 transition-colors duration-300 hover:bg-gold-400"
              >
                Contact School
              </a>
              <button
                onClick={onOpenAdmin}
                className="flex items-center gap-2 rounded-full border border-white/30 bg-[#0f4a35]/50 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-gold-400 hover:bg-[#0f4a35]/80"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-gold-300" />
                <span>Admin Login</span>
              </button>
            </div>
          </div>

          {/* Quick links */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
              Quick Navigation
            </h4>
            <ul className="space-y-2.5 text-sm font-medium text-white/90">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-block transition-all duration-300 hover:translate-x-1 hover:text-gold-300"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contacts */}
          <div className="lg:col-span-4 space-y-4">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
              School Contacts
            </h4>
            <div className="space-y-3.5 text-sm font-medium text-white/90">
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 w-4 h-4 shrink-0 text-gold-300" />
                <span>
                  Gatura, Gatanga Sub-County, P.O. Box 30-01013 Gatura, Murang'a County, Kenya{' '}
                  <a
                    href="https://www.google.com/maps?q=-0.859845,36.860207"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 font-bold text-gold-300 hover:underline"
                  >
                    (Google Map)
                  </a>
                </span>
              </p>
              <p className="flex items-center gap-3">
                <Phone className="w-4 h-4 shrink-0 text-gold-300" />
                <span>+254 793328863</span>
              </p>
              <p className="flex items-center gap-3">
                <Mail className="w-4 h-4 shrink-0 text-gold-300" />
                <span>gaturagirls@gmail.com</span>
              </p>
            </div>
          </div>

        </div>

        {/* Open Official School Sponsor lockup (fast 18KB WebP crest) */}
        <div className="flex flex-col sm:flex-row items-center gap-5 border-y border-white/20 py-6">
          <div className="shrink-0 rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-gold-400/50">
            <picture>
              <source srcSet="/assets/diocese-muranga-crest.webp" type="image/webp" />
              <img
                src="/assets/diocese-muranga-crest.png"
                alt="Catholic Diocese of Murang'a — Official School Sponsor crest"
                width={272}
                height={360}
                decoding="async"
                className="block h-24 sm:h-28 w-auto object-contain"
              />
            </picture>
          </div>
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold-300">
              Official School Sponsor
            </p>
            <h4 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white">
              Catholic Diocese of Murang'a
            </h4>
            <p className="text-xs sm:text-[13px] font-normal text-white/85 max-w-xl leading-relaxed">
              United in Love · Supporting holistic Catholic education and moral stewardship at St. Teresa Gatura Girls.
            </p>
          </div>
        </div>

        {/* Bottom strip */}
        <div className="flex flex-col items-center justify-between gap-4 text-xs font-medium text-white/90 sm:flex-row">
          <div className="text-center sm:text-left space-y-1.5">
            <p>
              © {new Date().getFullYear()} St. Teresa Gatura Girls Senior School. All Rights Reserved.
            </p>
            {onOpenLegal && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] text-white/85">
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="underline-offset-2 hover:underline hover:text-gold-300 transition-colors"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="underline-offset-2 hover:underline hover:text-gold-300 transition-colors"
                >
                  Terms of Service
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLegal('cookies')}
                  className="underline-offset-2 hover:underline hover:text-gold-300 transition-colors"
                >
                  Cookie &amp; Storage Notice
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <span>MoE &amp; KICD CBC Accredited</span>
            <button
              type="button"
              onClick={scrollToTop}
              className="rounded-full border border-white/30 p-2.5 text-white transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:bg-gold-500 hover:text-forest-950"
              title="Back to Top"
              aria-label="Back to top"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
};
