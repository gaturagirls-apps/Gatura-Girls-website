/**
 * St. Teresa Gatura Girls Senior School Website
 * License: Apache-2.0
 */
import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { BannerSlider } from './components/BannerSlider';
import { QuickStats } from './components/QuickStats';
import { AdmissionsStrip } from './components/AdmissionsStrip';
import { Leadership } from './components/Leadership';
import { FAQAccordion } from './components/FAQAccordion';
import { WeatherLocation } from './components/WeatherLocation';
import { GalleryGrid } from './components/GalleryGrid';
import { NewsJobsSection } from './components/NewsJobsSection';
import { ContactForm } from './components/ContactForm';
import { SchoolVideos } from './components/SchoolVideos';
import { AdminPanel } from './components/AdminPanel';
import { Footer } from './components/Footer';
import { JourneyLoader } from './components/JourneyLoader';
import { INITIAL_FAQS, INITIAL_LINKS } from './data/initialData';
import { LOCAL_GALLERY, LOCAL_HERO_SLIDES } from './data/localFallback';
import { FAQItem, UsefulLink } from './types';
import { useAppData } from './hooks/useAppData';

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

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-slate-950 text-[#14120F] dark:text-[#F3F0E9] transition-colors font-sans selection:bg-gold-400/40">
      
      <JourneyLoader />

      {offlineWarning && (
        <div className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-amber-950 px-4 py-2 text-center text-sm font-semibold shadow-md">
          Latest content is temporarily unavailable. Displaying previously cached information.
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
      <main>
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
        <SchoolVideos videos={featuredVideos} />

        {/* 6. Leadership Section */}
        <Leadership profiles={leadership} />

        {/* 7. CBC Senior Secondary Pathways & FAQ Accordion */}
        <FAQAccordion 
          faqs={faqs} 
        />

        {/* 8. Location, Live Google Map, Altitude & Weather Widget */}
        <WeatherLocation />

        {/* 9. Campus Photo Gallery */}
        <GalleryGrid
          gallery={gallery.length > 0 ? gallery : LOCAL_GALLERY}
          categoryCounts={gallery.length > 0 ? galleryCategoryCounts : undefined}
          activeCategory={galleryCategory}
          onCategoryChange={onGalleryCategoryChange}
          hasMore={galleryHasMore}
          loadingMore={loadingMoreGallery}
          onLoadMore={onLoadMoreGallery}
        />

        {/* 10. News & Career Vacancies Noticeboard */}
        <NewsJobsSection
          news={news}
          jobs={jobs}
          links={links}
          newsCount={newsCount}
          jobsCount={jobsCount}
          newsCategory={newsCategory}
          onNewsCategoryChange={onNewsCategoryChange}
          newsHasMore={newsHasMore}
          loadingMoreNews={loadingMoreNews}
          onLoadMoreNews={onLoadMoreNews}
          jobsHasMore={jobsHasMore}
          loadingMoreJobs={loadingMoreJobs}
          onLoadMoreJobs={onLoadMoreJobs}
        />

        {/* 11. Contact Us & Instant Form */}
        <ContactForm />
      </main>

      {/* Footer */}
      <Footer
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {/* Admin Panel Modal */}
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
    </div>
  );
}
