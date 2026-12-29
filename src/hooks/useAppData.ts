import { useState, useEffect, useCallback, useRef } from 'react';
import {
  newsService,
  jobsService,
  bannersService,
  galleryService,
  leadershipService,
  heroSlidesService,
  featuredVideosService,
} from '../services/firebaseService';
import { QueryDocumentSnapshot, DocumentData } from '../firebase';
import { PUBLIC_STATIC_MODE } from '../config/dataMode';
import { STATIC_PUBLIC_DATA } from '../data/localFallback';
import {
  NewsItem,
  JobPosting,
  BannerAd,
  GalleryItem,
  LeadershipProfile,
  HeroSlide,
  FeaturedVideo,
} from '../types';

export interface AppData {
  news: NewsItem[];
  jobs: JobPosting[];
  banners: BannerAd[];
  gallery: GalleryItem[];
  leadership: LeadershipProfile[];
  heroSlides: HeroSlide[];
  featuredVideos: FeaturedVideo[];
}

const PAGE_SIZES = {
  news: 6,
  jobs: 6,
  gallery: 6,
  banners: 20,
  heroSlides: 15,
  leadership: 30,
  featuredVideos: 24,
} as const;

const CACHE_TTL: Record<keyof AppData, number> = {
  news: 30 * 60 * 1000, // 30 minutes
  jobs: 2 * 60 * 60 * 1000, // 2 hours
  banners: 60 * 60 * 1000, // 1 hour
  gallery: 6 * 60 * 60 * 1000, // 6 hours
  leadership: 24 * 60 * 60 * 1000, // 24 hours
  heroSlides: 2 * 60 * 60 * 1000, // 2 hours
  featuredVideos: 24 * 60 * 60 * 1000, // 24 hours
};

// After a failed read (e.g. quota exceeded) stop hitting Firestore for a while and serve cached data
const FAILURE_BACKOFF_MS = 15 * 60 * 1000;
const BACKOFF_KEY = 'st_teresa_fetch_backoff_until';
const COUNTS_CACHE_KEY = 'st_teresa_cache_counts';

interface CacheEntry<T> {
  data: T[];
  timestamp: number;
}

interface CountsState {
  news: number | null;
  jobs: number | null;
  gallery: number | null;
  galleryByCategory: Record<string, number>;
  timestamp: number;
}

// Per-category server counts removed to keep daily Firestore reads minimal; total counts are cached.

function inBackoff(): boolean {
  try {
    return Number(localStorage.getItem(BACKOFF_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

function startBackoff() {
  try {
    localStorage.setItem(BACKOFF_KEY, String(Date.now() + FAILURE_BACKOFF_MS));
  } catch {
    // ignore storage errors
  }
}

function loadCacheEntry<T>(key: string): CacheEntry<T> | null {
  try {
    const saved = localStorage.getItem(`st_teresa_cache_${key}`);
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore parse errors
  }
  return null;
}

function loadCacheData<T>(key: string): T[] {
  const entry = loadCacheEntry<T>(key);
  if (entry && Array.isArray(entry.data)) {
    return entry.data;
  }
  if (Array.isArray(entry)) {
    return entry;
  }
  return [];
}

function saveCache<T>(key: string, data: T[]) {
  try {
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
    };
    localStorage.setItem(`st_teresa_cache_${key}`, JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

function loadCachedCounts(): CountsState {
  try {
    const raw = localStorage.getItem(COUNTS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        news: typeof parsed.news === 'number' ? parsed.news : null,
        jobs: typeof parsed.jobs === 'number' ? parsed.jobs : null,
        gallery: typeof parsed.gallery === 'number' ? parsed.gallery : null,
        galleryByCategory:
          parsed.galleryByCategory && typeof parsed.galleryByCategory === 'object'
            ? parsed.galleryByCategory
            : {},
        timestamp: Number(parsed.timestamp) || 0,
      };
    }
  } catch {
    // ignore
  }
  return { news: null, jobs: null, gallery: null, galleryByCategory: {}, timestamp: 0 };
}

function saveCachedCounts(counts: CountsState) {
  try {
    localStorage.setItem(COUNTS_CACHE_KEY, JSON.stringify(counts));
  } catch {
    // ignore
  }
}

function loadInitialData(): AppData {
  if (PUBLIC_STATIC_MODE) {
    return {
      news: STATIC_PUBLIC_DATA.news,
      jobs: STATIC_PUBLIC_DATA.jobs,
      banners: STATIC_PUBLIC_DATA.banners,
      gallery: STATIC_PUBLIC_DATA.gallery,
      leadership: STATIC_PUBLIC_DATA.leadership,
      heroSlides: STATIC_PUBLIC_DATA.heroSlides,
      featuredVideos: STATIC_PUBLIC_DATA.featuredVideos,
    };
  }
  return {
    news: loadCacheData('news'),
    jobs: loadCacheData('jobs'),
    banners: loadCacheData('banners'),
    gallery: loadCacheData('gallery'),
    leadership: loadCacheData('leadership'),
    heroSlides: loadCacheData('heroSlides'),
    featuredVideos: loadCacheData('featuredVideos'),
  };
}

function loadInitialCounts() {
  if (PUBLIC_STATIC_MODE) {
    return {
      news: STATIC_PUBLIC_DATA.news.length,
      jobs: STATIC_PUBLIC_DATA.jobs.length,
      gallery: STATIC_PUBLIC_DATA.gallery.length,
      galleryByCategory: { All: STATIC_PUBLIC_DATA.gallery.length } as Record<string, number>,
    };
  }
  const cached = loadCachedCounts();
  return {
    news: cached.news,
    jobs: cached.jobs,
    gallery: cached.gallery,
    galleryByCategory: cached.galleryByCategory,
  };
}

export function useAppData() {
  const [data, setData] = useState<AppData>(() => loadInitialData());
  const [counts, setCounts] = useState<{
    news: number | null;
    jobs: number | null;
    gallery: number | null;
    galleryByCategory: Record<string, number>;
  }>(() => loadInitialCounts());
  const [offlineWarning, setOfflineWarning] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [adminLoadedLive, setAdminLoadedLive] = useState(false);

  // Server-side pagination state
  const [galleryCategory, setGalleryCategory] = useState<string>('All');
  const [galleryCursor, setGalleryCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [galleryHasMore, setGalleryHasMore] = useState(false);
  const [loadingMoreGallery, setLoadingMoreGallery] = useState(false);

  const [newsCategory, setNewsCategory] = useState<string>('All');
  const [newsCursor, setNewsCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [newsHasMore, setNewsHasMore] = useState(false);
  const [loadingMoreNews, setLoadingMoreNews] = useState(false);

  const [jobsCursor, setJobsCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [jobsHasMore, setJobsHasMore] = useState(false);
  const [loadingMoreJobs, setLoadingMoreJobs] = useState(false);

  const galleryCategoryRef = useRef(galleryCategory);
  const newsCategoryRef = useRef(newsCategory);
  const inFlightRef = useRef(false);
  galleryCategoryRef.current = galleryCategory;
  newsCategoryRef.current = newsCategory;

  const isStale = (key: keyof AppData, now: number) => {
    const entry = loadCacheEntry<any>(key);
    return !entry || now - entry.timestamp > CACHE_TTL[key];
  };

  const refreshData = useCallback(async (force: boolean = false) => {
    if (!force && inBackoff()) return;
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    setIsRefreshing(true);
    setOfflineWarning(false);

    try {
      const now = Date.now();
      const tasks: Promise<void>[] = [];
      let hadError = false;

      if (force || isStale('banners', now)) {
        tasks.push(
          bannersService
            .fetchPage<BannerAd>({
              pageSize: PAGE_SIZES.banners,
              // Matches firestore.rules: public reads may only list active banners
              filters: [{ field: 'active', op: '==', value: true }],
              orderByField: 'order',
              orderDirection: 'asc',
            })
            .then((page) => {
              saveCache('banners', page.items);
              setData((prev) => ({ ...prev, banners: page.items }));
            })
            .catch((err) => {
              console.warn('Failed to fetch banners:', err);
              hadError = true;
            })
        );
      }

      if (force || isStale('heroSlides', now)) {
        tasks.push(
          heroSlidesService
            .fetchPage<HeroSlide>({
              pageSize: PAGE_SIZES.heroSlides,
              orderByField: 'order',
              orderDirection: 'asc',
            })
            .then((page) => {
              saveCache('heroSlides', page.items);
              setData((prev) => ({ ...prev, heroSlides: page.items }));
            })
            .catch((err) => {
              console.warn('Failed to fetch heroSlides:', err);
              hadError = true;
            })
        );
      }

      if (force || isStale('leadership', now)) {
        tasks.push(
          leadershipService
            .fetchPage<LeadershipProfile>({
              pageSize: PAGE_SIZES.leadership,
              orderByField: 'order',
              orderDirection: 'asc',
            })
            .then((page) => {
              saveCache('leadership', page.items);
              setData((prev) => ({ ...prev, leadership: page.items }));
            })
            .catch((err) => {
              console.warn('Failed to fetch leadership:', err);
              hadError = true;
            })
        );
      }

      if (force || isStale('featuredVideos', now)) {
        tasks.push(
          featuredVideosService
            .fetchPage<FeaturedVideo>({
              pageSize: PAGE_SIZES.featuredVideos,
              orderByField: 'featured',
              orderDirection: 'desc',
              secondaryOrderByField: 'order',
              secondaryDirection: 'asc',
            })
            .then((page) => {
              saveCache('featuredVideos', page.items);
              setData((prev) => ({ ...prev, featuredVideos: page.items }));
            })
            .catch((err) => {
              console.warn('Failed to fetch featured_videos:', err);
              hadError = true;
            })
        );
      }

      if (force || isStale('news', now)) {
        const activeCat = newsCategoryRef.current;
        tasks.push(
          newsService
            .fetchPage<NewsItem>({
              pageSize: PAGE_SIZES.news,
              filters:
                activeCat !== 'All'
                  ? [{ field: 'category', op: '==', value: activeCat }]
                  : undefined,
              orderByField: 'createdAt',
              orderDirection: 'desc',
            })
            .then((page) => {
              if (activeCat === 'All') saveCache('news', page.items);
              setData((prev) => ({ ...prev, news: page.items }));
              setNewsCursor(page.lastDoc);
              setNewsHasMore(page.hasMore);
            })
            .catch((err) => {
              console.warn('Failed to fetch news:', err);
              hadError = true;
            })
        );
      }

      if (force || isStale('jobs', now)) {
        tasks.push(
          jobsService
            .fetchPage<JobPosting>({
              pageSize: PAGE_SIZES.jobs,
              orderByField: 'createdAt',
              orderDirection: 'desc',
            })
            .then((page) => {
              saveCache('jobs', page.items);
              setData((prev) => ({ ...prev, jobs: page.items }));
              setJobsCursor(page.lastDoc);
              setJobsHasMore(page.hasMore);
            })
            .catch((err) => {
              console.warn('Failed to fetch jobs:', err);
              hadError = true;
            })
        );
      }

      if (force || isStale('gallery', now)) {
        const activeCat = galleryCategoryRef.current;
        tasks.push(
          galleryService
            .fetchPage<GalleryItem>({
              pageSize: PAGE_SIZES.gallery,
              filters:
                activeCat !== 'All'
                  ? [{ field: 'category', op: '==', value: activeCat }]
                  : undefined,
              orderByField: 'createdAt',
              orderDirection: 'desc',
            })
            .then((page) => {
              if (activeCat === 'All') saveCache('gallery', page.items);
              setData((prev) => ({ ...prev, gallery: page.items }));
              setGalleryCursor(page.lastDoc);
              setGalleryHasMore(page.hasMore);
            })
            .catch((err) => {
              console.warn('Failed to fetch gallery:', err);
              hadError = true;
            })
        );
      }

      const cachedCounts = loadCachedCounts();
      const countsStale = now - cachedCounts.timestamp > CACHE_TTL.gallery;
      if (force || countsStale) {
        tasks.push(
          Promise.all([
            newsService.count(),
            jobsService.count(),
            galleryService.count(),
          ])
            .then(([newsTotal, jobsTotal, galleryTotal]) => {
              const nextState = {
                news: newsTotal,
                jobs: jobsTotal,
                gallery: galleryTotal,
                galleryByCategory: { All: galleryTotal },
              };
              setCounts(nextState);
              saveCachedCounts({ ...nextState, timestamp: Date.now() });
            })
            .catch((err) => {
              console.warn('Failed to fetch collection counts:', err);
              hadError = true;
            })
        );
      }

      if (tasks.length > 0) {
        await Promise.all(tasks);
      }

      if (hadError) {
        startBackoff();
        setOfflineWarning(true);
      } else {
        setAdminLoadedLive(true);
      }
    } catch (error) {
      console.error('Failed to fetch from Firestore:', error);
      startBackoff();
      setOfflineWarning(true);
    } finally {
      inFlightRef.current = false;
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('st_teresa_cache_messages');
    } catch {
      // ignore
    }
    // In static mode, public visitors trigger zero Firestore reads or writes.
    if (PUBLIC_STATIC_MODE) return;
    refreshData(false);
  }, [refreshData]);

  const handleGalleryCategoryChange = useCallback(async (category: string) => {
    setGalleryCategory(category);
    if (PUBLIC_STATIC_MODE && !adminLoadedLive) return;
    setLoadingMoreGallery(true);
    try {
      const page = await galleryService.fetchPage<GalleryItem>({
        pageSize: PAGE_SIZES.gallery,
        filters:
          category !== 'All' ? [{ field: 'category', op: '==', value: category }] : undefined,
        orderByField: 'createdAt',
        orderDirection: 'desc',
      });
      if (category === 'All') saveCache('gallery', page.items);
      setData((prev) => ({ ...prev, gallery: page.items }));
      setGalleryCursor(page.lastDoc);
      setGalleryHasMore(page.hasMore);
    } catch (err) {
      console.warn('Failed to filter gallery:', err);
    } finally {
      setLoadingMoreGallery(false);
    }
  }, [adminLoadedLive]);

  const loadMoreGallery = useCallback(async () => {
    if (PUBLIC_STATIC_MODE && !adminLoadedLive) return;
    if (!galleryHasMore || !galleryCursor || loadingMoreGallery) return;
    setLoadingMoreGallery(true);
    try {
      const cat = galleryCategoryRef.current;
      const page = await galleryService.fetchPage<GalleryItem>({
        pageSize: PAGE_SIZES.gallery,
        filters: cat !== 'All' ? [{ field: 'category', op: '==', value: cat }] : undefined,
        orderByField: 'createdAt',
        orderDirection: 'desc',
        cursor: galleryCursor,
      });
      setData((prev) => ({ ...prev, gallery: [...prev.gallery, ...page.items] }));
      setGalleryCursor(page.lastDoc);
      setGalleryHasMore(page.hasMore);
    } catch (err) {
      console.warn('Failed to load more gallery items:', err);
    } finally {
      setLoadingMoreGallery(false);
    }
  }, [adminLoadedLive, galleryHasMore, galleryCursor, loadingMoreGallery]);

  const handleNewsCategoryChange = useCallback(async (category: string) => {
    setNewsCategory(category);
    if (PUBLIC_STATIC_MODE && !adminLoadedLive) return;
    setLoadingMoreNews(true);
    try {
      const page = await newsService.fetchPage<NewsItem>({
        pageSize: PAGE_SIZES.news,
        filters:
          category !== 'All' ? [{ field: 'category', op: '==', value: category }] : undefined,
        orderByField: 'createdAt',
        orderDirection: 'desc',
      });
      if (category === 'All') saveCache('news', page.items);
      setData((prev) => ({ ...prev, news: page.items }));
      setNewsCursor(page.lastDoc);
      setNewsHasMore(page.hasMore);
    } catch (err) {
      console.warn('Failed to filter news:', err);
    } finally {
      setLoadingMoreNews(false);
    }
  }, [adminLoadedLive]);

  const loadMoreNews = useCallback(async () => {
    if (PUBLIC_STATIC_MODE && !adminLoadedLive) return;
    if (!newsHasMore || !newsCursor || loadingMoreNews) return;
    setLoadingMoreNews(true);
    try {
      const cat = newsCategoryRef.current;
      const page = await newsService.fetchPage<NewsItem>({
        pageSize: PAGE_SIZES.news,
        filters: cat !== 'All' ? [{ field: 'category', op: '==', value: cat }] : undefined,
        orderByField: 'createdAt',
        orderDirection: 'desc',
        cursor: newsCursor,
      });
      setData((prev) => ({ ...prev, news: [...prev.news, ...page.items] }));
      setNewsCursor(page.lastDoc);
      setNewsHasMore(page.hasMore);
    } catch (err) {
      console.warn('Failed to load more news:', err);
    } finally {
      setLoadingMoreNews(false);
    }
  }, [adminLoadedLive, newsHasMore, newsCursor, loadingMoreNews]);

  const loadMoreJobs = useCallback(async () => {
    if (PUBLIC_STATIC_MODE && !adminLoadedLive) return;
    if (!jobsHasMore || !jobsCursor || loadingMoreJobs) return;
    setLoadingMoreJobs(true);
    try {
      const page = await jobsService.fetchPage<JobPosting>({
        pageSize: PAGE_SIZES.jobs,
        orderByField: 'createdAt',
        orderDirection: 'desc',
        cursor: jobsCursor,
      });
      setData((prev) => ({ ...prev, jobs: [...prev.jobs, ...page.items] }));
      setJobsCursor(page.lastDoc);
      setJobsHasMore(page.hasMore);
    } catch (err) {
      console.warn('Failed to load more jobs:', err);
    } finally {
      setLoadingMoreJobs(false);
    }
  }, [adminLoadedLive, jobsHasMore, jobsCursor, loadingMoreJobs]);

  const updateCollection = useCallback(
    <K extends keyof AppData>(key: K, newData: AppData[K] | ((prev: AppData[K]) => AppData[K])) => {
      setData((prev) => {
        const updatedValue =
          typeof newData === 'function' ? (newData as Function)(prev[key]) : newData;
        saveCache(key, updatedValue as any[]);
        return { ...prev, [key]: updatedValue };
      });
    },
    []
  );

  return {
    ...data,
    newsCount: counts.news ?? undefined,
    jobsCount: counts.jobs ?? undefined,
    galleryCount: counts.gallery ?? undefined,
    galleryCategoryCounts: counts.galleryByCategory,
    galleryCategory,
    galleryHasMore,
    loadingMoreGallery,
    onGalleryCategoryChange: handleGalleryCategoryChange,
    onLoadMoreGallery: loadMoreGallery,
    newsCategory,
    newsHasMore,
    loadingMoreNews,
    onNewsCategoryChange: handleNewsCategoryChange,
    onLoadMoreNews: loadMoreNews,
    jobsHasMore,
    loadingMoreJobs,
    onLoadMoreJobs: loadMoreJobs,
    offlineWarning,
    isRefreshing,
    adminLoadedLive,
    refreshData,
    updateCollection,
  };
}
