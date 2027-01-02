/**
 * St. Teresa Gatura Girls Senior School Website
 * License: Apache-2.0
 */
import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { MessageCircle, X } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { BannerSlider } from './components/BannerSlider';
import { QuickStats } from './components/QuickStats';
import { AdmissionsStrip } from './components/AdmissionsStrip';
import { Leadership } from './components/Leadership';
import { FAQAccordion, CombinationInquiryPayload } from './components/FAQAccordion';
import { WeatherLocation } from './components/WeatherLocation';
import { GalleryGrid } from './components/GalleryGrid';
import { NewsJobsSection } from './components/NewsJobsSection';
import { ContactForm, ContactPrefill } from './components/ContactForm';
import { SchoolVideos } from './components/SchoolVideos';
import { Footer } from './components/Footer';
import { JourneyLoader } from './components/JourneyLoader';
import { LegalModal, LegalTab } from './components/LegalModal';
import { INITIAL_FAQS, INITIAL_LINKS } from './data/initialData';
import { LOCAL_GALLERY, LOCAL_HERO_SLIDES } from './data/localFallback';
import { FAQItem, UsefulLink } from './types';
import { useAppData } from './hooks/useAppData';
import { PUBLIC_STATIC_MODE } from './config/dataMode';
import { SCHOOL_PHONE_RAW } from './utils/enquiries';

// Code-split Admin Console so public visitors never download admin/editor JS
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((mod) => ({ default: mod.AdminPanel }))
);

export default function App() {
  const {
    news,
    jobs,
    banners,
    gallery,
    leadership,
    heroSlides,
    featuredVideos,
    newsCount,
    jobsCount,
    galleryCount,
    galleryCategoryCounts,
    galleryCategory,
    galleryHasMore,
    loadingMoreGallery,
    onGalleryCategoryChange,
    onLoadMoreGallery,
    newsCategory,
    newsHasMore,
    loadingMoreNews,
    onNewsCategoryChange,
    onLoadMoreNews,
    jobsHasMore,
    loadingMoreJobs,
    onLoadMoreJobs,
    offlineWarning,
    adminLoadedLive,
    refreshData,
    updateCollection,
  } = useAppData();

  const [faqs, setFaqs] = useState<FAQItem[]>(INITIAL_FAQS);
  const [links, setLinks] = useState<UsefulLink[]>(INITIAL_LINKS);

  // Global State
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark' || 
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  
  const [activeSection, setActiveSection] = useState('hero');
  const [adminOpen, setAdminOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [contactPrefill, setContactPrefill] = useState<ContactPrefill | null>(null);

  useEffect(() => {
    if (offlineWarning) setWarningDismissed(false);
  }, [offlineWarning]);

  // Dynamic canonical & og:url for accurate SEO on whichever domain hosts the site
  useEffect(() => {
    try {
      const canonicalUrl = window.location.origin + window.location.pathname;
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;

      let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
      if (!ogUrl) {
        ogUrl = document.createElement('meta');
        ogUrl.setAttribute('property', 'og:url');
        document.head.appendChild(ogUrl);
      }
      ogUrl.content = canonicalUrl;
    } catch {
      // ignore DOM edge cases
    }
  }, []);

  // Handle Dark Mode HTML class
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    // The hero animates itself; everything else reveals as it nears the viewport.
    const sections = document.querySelectorAll<HTMLElement>('main > *:not(#hero)');

    if (!('IntersectionObserver' in window)) {
      sections.forEach((section) => section.classList.add('is-visible'));
      return;
    }

    // threshold 0: very tall sections (e.g. About) must still reveal on short screens
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0, rootMargin: '0px 0px -12% 0px' }
    );

    sections.forEach((section) => {
      section.classList.add('reveal-on-scroll');
      observer.observe(section);
    });

    // A fast scroll can jump past a section between frames, so the observer never
    // sees it intersect. Reveal anything at or above the viewport bottom as a fallback.
    let ticking = false;
    const revealPassed = () => {
      ticking = false;
      sections.forEach((section) => {
        if (
          !section.classList.contains('is-visible') &&
          section.getBoundingClientRect().top < window.innerHeight * 0.9
        ) {
          section.classList.add('is-visible');
          observer.unobserve(section);
        }
      });
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(revealPassed);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    revealPassed();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const handleExplorePrograms = () => {
    const elem = document.getElementById('about');
    if (elem) elem.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInquireCombination = (combo: CombinationInquiryPayload) => {
    setContactPrefill({
      subject: 'Grade 10 CBC Placement',
      message: `Hello St. Teresa Gatura Girls administration, I would like to inquire about subject combination ${combo.code} (${combo.pathway} – ${combo.track}): ${combo.subjects.join(', ')}.`,
      token: Date.now(),
    });
  };

  const quickWhatsAppUrl = `https://wa.me/${SCHOOL_PHONE_RAW}?text=${encodeURIComponent(
    'Hello St. Teresa Gatura Girls Senior School, I would like to make an enquiry.'
  )}`;

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-slate-950 text-[#14120F] dark:text-[#F3F0E9] transition-colors font-sans selection:bg-gold-400/40">
      
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[250] focus:px-4 focus:py-2.5 focus:rounded-full focus:bg-gold-500 focus:text-forest-950 focus:font-bold focus:text-sm focus:shadow-xl"
      >
        Skip to main content
      </a>

      <JourneyLoader />

      {!PUBLIC_STATIC_MODE && offlineWarning && !warningDismissed && !adminOpen && (
        <div
          role="status"
          className="fixed bottom-4 left-4 right-20 sm:right-auto sm:max-w-md z-40 flex items-center justify-between gap-3 rounded-2xl bg-amber-500 text-amber-950 px-4 py-3 text-xs sm:text-sm font-semibold shadow-xl border border-amber-600/30"
        >
          <span>Latest updates are temporarily unavailable. Showing cached school info.</span>
          <button
            type="button"
            onClick={() => setWarningDismissed(true)}
            aria-label="Dismiss notice"
            className="p-1 rounded-lg hover:bg-amber-600/20 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Floating Glassmorphic Header */}
      <Navbar
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {/* Main Content Flow */}
      <main id="main-content">
        {/* 1. Hero Section */}
        <Hero
          slides={heroSlides.length > 0 ? heroSlides : LOCAL_HERO_SLIDES}
          onExplorePrograms={handleExplorePrograms}
        />

        {/* 2. Quick Stats floating over the hero edge */}
        <QuickStats />

        {/* 3. Admissions call to action (switches to next year's intake from November) */}
        <AdmissionsStrip />

        {/* 4. Rotating Announcement Banners */}
        <BannerSlider
          banners={banners}
        />

        {/* 5. Single Compact School Videos Showcase */}
        {(!PUBLIC_STATIC_MODE || featuredVideos.length > 0) && (
          <SchoolVideos videos={featuredVideos} />
        )}

        {/* 6. Leadership Section */}
        <Leadership profiles={leadership} />

        {/* 7. CBC Senior Secondary Pathways & FAQ Accordion */}
        <FAQAccordion
          faqs={faqs}
          onInquireCombination={handleInquireCombination}
        />

        {/* 8. Location, Live Google Map, Altitude & Weather Widget */}
        <WeatherLocation />

        {/* 9. Campus Photo Gallery */}
        <GalleryGrid
          gallery={gallery.length > 0 ? gallery : LOCAL_GALLERY}
          categoryCounts={!PUBLIC_STATIC_MODE && gallery.length > 0 ? galleryCategoryCounts : undefined}
          activeCategory={galleryCategory}
          onCategoryChange={PUBLIC_STATIC_MODE && !adminLoadedLive ? undefined : onGalleryCategoryChange}
          hasMore={PUBLIC_STATIC_MODE && !adminLoadedLive ? false : galleryHasMore}
          loadingMore={loadingMoreGallery}
          onLoadMore={PUBLIC_STATIC_MODE && !adminLoadedLive ? undefined : onLoadMoreGallery}
        />

        {/* 10. News & Career Vacancies Noticeboard */}
        <NewsJobsSection
          news={news}
          jobs={jobs}
          links={links}
          newsCount={newsCount}
          jobsCount={jobsCount}
          newsCategory={newsCategory}
          onNewsCategoryChange={PUBLIC_STATIC_MODE && !adminLoadedLive ? undefined : onNewsCategoryChange}
          newsHasMore={PUBLIC_STATIC_MODE && !adminLoadedLive ? false : newsHasMore}
          loadingMoreNews={loadingMoreNews}
          onLoadMoreNews={PUBLIC_STATIC_MODE && !adminLoadedLive ? undefined : onLoadMoreNews}
          jobsHasMore={PUBLIC_STATIC_MODE && !adminLoadedLive ? false : jobsHasMore}
          loadingMoreJobs={loadingMoreJobs}
          onLoadMoreJobs={PUBLIC_STATIC_MODE && !adminLoadedLive ? undefined : onLoadMoreJobs}
        />

        {/* 11. Contact Us & Instant Form */}
        <ContactForm
          prefill={contactPrefill}
          onOpenPrivacy={() => setLegalTab('privacy')}
        />
      </main>

      {/* Footer */}
      <Footer
        onOpenAdmin={() => setAdminOpen(true)}
        onOpenLegal={(tab) => setLegalTab(tab)}
      />

      {/* Legal Notices Modal */}
      <LegalModal
        activeTab={legalTab}
        onChangeTab={setLegalTab}
        onClose={() => setLegalTab(null)}
      />

      {/* Quick Floating WhatsApp Button (hidden while Admin Console is open) */}
      {!adminOpen && (
        <a
          href={quickWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with St. Teresa Gatura Girls on WhatsApp"
          title="WhatsApp School Office"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1fb858] text-slate-950 font-bold text-xs px-4 py-3.5 shadow-xl shadow-black/25 transition-transform duration-300 hover:scale-105"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="hidden sm:inline">WhatsApp Us</span>
        </a>
      )}

      {/* Admin Panel Modal (lazy-loaded only when opened) */}
      {adminOpen && (
        <Suspense fallback={null}>
          <AdminPanel
            isOpen={adminOpen}
            onClose={() => setAdminOpen(false)}
            news={news}
            jobs={jobs}
            banners={banners}
            gallery={gallery}
            leadership={leadership}
            heroSlides={heroSlides}
            featuredVideos={featuredVideos}
            links={links}
            adminLoadedLive={adminLoadedLive}
            onRefreshData={refreshData}
            galleryCount={galleryCount}
            newsCount={newsCount}
            jobsCount={jobsCount}
            galleryHasMore={galleryHasMore}
            loadingMoreGallery={loadingMoreGallery}
            onLoadMoreGallery={onLoadMoreGallery}
            newsHasMore={newsHasMore}
            loadingMoreNews={loadingMoreNews}
            onLoadMoreNews={onLoadMoreNews}
            jobsHasMore={jobsHasMore}
            loadingMoreJobs={loadingMoreJobs}
            onLoadMoreJobs={onLoadMoreJobs}
            setNews={(data) => updateCollection('news', data)}
            setJobs={(data) => updateCollection('jobs', data)}
            setBanners={(data) => updateCollection('banners', data)}
            setGallery={(data) => updateCollection('gallery', data)}
            setLeadership={(data) => updateCollection('leadership', data)}
            setHeroSlides={(data) => updateCollection('heroSlides', data)}
            setFeaturedVideos={(data) => updateCollection('featuredVideos', data)}
          />
        </Suspense>
      )}

      {/* Privacy-friendly visitor analytics & Core Web Vitals (zero Firestore quota) */}
      {import.meta.env.PROD &&
        typeof window !== 'undefined' &&
        !window.location.hostname.endsWith('.run.app') && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
    </div>
  );
}
