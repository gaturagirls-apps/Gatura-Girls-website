/// <reference types="vite/client" />
import {
  BannerAd,
  FeaturedVideo,
  GalleryItem,
  HeroSlide,
  JobPosting,
  LeadershipProfile,
  NewsItem,
} from '../types';
import snapshot from './staticSnapshot.json';

/**
 * Offline / static bundle content. Drop images into:
 *   src/assets/fallback/hero/*                      -> hero slides
 *   src/assets/fallback/gallery/<Category>/*        -> gallery photos
 * where <Category> is Events, Facilities, Sports, Academics or "Student Life".
 *
 * When PUBLIC_STATIC_MODE is true, these images (plus any records exported into
 * src/data/staticSnapshot.json from the Admin Console) power the entire public
 * website with ZERO Firestore reads or writes.
 */
const heroFiles = import.meta.glob('../assets/fallback/hero/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const galleryFiles = import.meta.glob('../assets/fallback/gallery/*/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const CATEGORIES: GalleryItem['category'][] = ['Events', 'Facilities', 'Sports', 'Academics', 'Student Life'];

const readableName = (path: string) =>
  decodeURIComponent(path.split('/').pop() || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();

export const LOCAL_HERO_SLIDES: HeroSlide[] = Object.entries(heroFiles)
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([path, url], i) => ({
    id: `local-hero-${i}`,
    image: url,
    title: 'St. Teresa Gatura Girls',
    subtitle: 'Nurturing excellence, character and faith',
    tag: 'Welcome',
    order: i,
  }));

export const LOCAL_GALLERY: GalleryItem[] = Object.entries(galleryFiles)
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .flatMap(([path, url], i) => {
    const folder = path.split('/').slice(-2, -1)[0];
    const category = CATEGORIES.find((c) => c.toLowerCase() === folder.toLowerCase());
    if (!category) return [];
    const name = readableName(path);
    return [{ id: `local-gallery-${i}`, title: name, category, imageUrl: url, caption: name }];
  });

const rawSnapshot = snapshot as {
  exportedAt?: string | null;
  news?: NewsItem[];
  jobs?: JobPosting[];
  banners?: BannerAd[];
  gallery?: GalleryItem[];
  leadership?: LeadershipProfile[];
  heroSlides?: HeroSlide[];
  featuredVideos?: FeaturedVideo[];
};

const snapshotHero = Array.isArray(rawSnapshot.heroSlides) ? rawSnapshot.heroSlides : [];
const snapshotGallery = Array.isArray(rawSnapshot.gallery) ? rawSnapshot.gallery : [];
const snapshotBanners = Array.isArray(rawSnapshot.banners)
  ? rawSnapshot.banners.filter((b) => b && b.active)
  : [];

export const STATIC_PUBLIC_DATA = {
  news: Array.isArray(rawSnapshot.news) ? rawSnapshot.news : [],
  jobs: Array.isArray(rawSnapshot.jobs) ? rawSnapshot.jobs : [],
  banners: snapshotBanners,
  gallery: snapshotGallery.length > 0 ? snapshotGallery : LOCAL_GALLERY,
  leadership: Array.isArray(rawSnapshot.leadership) ? rawSnapshot.leadership : [],
  heroSlides: snapshotHero.length > 0 ? snapshotHero : LOCAL_HERO_SLIDES,
  featuredVideos: Array.isArray(rawSnapshot.featuredVideos) ? rawSnapshot.featuredVideos : [],
};

