import React, { useState, useEffect, useRef } from 'react';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from '../firebase';
import {
  NewsItem,
  JobPosting,
  BannerAd,
  GalleryItem,
  LeadershipProfile,
  UsefulLink,
  HeroSlide,
  FeaturedVideo,
} from '../types';
import { ADMIN_EMAILS, isAuthorizedAdminEmail } from '../utils/validation';
import { PUBLIC_STATIC_MODE } from '../config/dataMode';
import {
  getStoredCloudinaryConfig,
  saveCloudinaryConfig,
  uploadToCloudinary,
  CloudinaryConfig,
} from '../utils/cloudinary';
import { EnquiryDesk } from './EnquiryDesk';
import { ConfirmModalConfig } from './admin/shared';
import { HeroTab } from './admin/HeroTab';
import { VideosTab } from './admin/VideosTab';
import { LeadershipTab } from './admin/LeadershipTab';
import { GalleryTab } from './admin/GalleryTab';
import { BannersTab } from './admin/BannersTab';
import { NewsTab } from './admin/NewsTab';
import { JobsTab } from './admin/JobsTab';
import { TrafficTab } from './admin/TrafficTab';
import {
  ShieldCheck,
  Lock,
  X,
  LogOut,
  Newspaper,
  Briefcase,
  Image as ImageIcon,
  Users,
  MessageSquare,
  CheckCircle2,
  Megaphone,
  Camera,
  Film,
  Loader2,
  Check,
  Cloud,
  Trash2,
  Download,
  BarChart3,
} from 'lucide-react';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  news: NewsItem[];
  jobs: JobPosting[];
  banners: BannerAd[];
  gallery: GalleryItem[];
  leadership: LeadershipProfile[];
  heroSlides?: HeroSlide[];
  featuredVideos?: FeaturedVideo[];
  links: UsefulLink[];
  adminLoadedLive?: boolean;
  onRefreshData: (force?: boolean) => void;
  galleryCount?: number;
  newsCount?: number;
  jobsCount?: number;
  galleryHasMore?: boolean;
  loadingMoreGallery?: boolean;
  onLoadMoreGallery?: () => void;
  newsHasMore?: boolean;
  loadingMoreNews?: boolean;
  onLoadMoreNews?: () => void;
  jobsHasMore?: boolean;
  loadingMoreJobs?: boolean;
  onLoadMoreJobs?: () => void;
  setNews?: React.Dispatch<React.SetStateAction<NewsItem[]>>;
  setJobs?: React.Dispatch<React.SetStateAction<JobPosting[]>>;
  setBanners?: React.Dispatch<React.SetStateAction<BannerAd[]>>;
  setGallery?: React.Dispatch<React.SetStateAction<GalleryItem[]>>;
  setLeadership?: React.Dispatch<React.SetStateAction<LeadershipProfile[]>>;
  setHeroSlides?: React.Dispatch<React.SetStateAction<HeroSlide[]>>;
  setFeaturedVideos?: React.Dispatch<React.SetStateAction<FeaturedVideo[]>>;
}

type AdminTab =
  | 'hero'
  | 'videos'
  | 'leadership'
  | 'gallery'
  | 'banners'
  | 'news'
  | 'jobs'
  | 'messages'
  | 'traffic';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  isOpen,
  onClose,
  news,
  jobs,
  banners,
  gallery,
  leadership,
  heroSlides = [],
  featuredVideos = [],
  adminLoadedLive = false,
  onRefreshData,
  galleryCount,
  newsCount,
  jobsCount,
  galleryHasMore = false,
  loadingMoreGallery = false,
  onLoadMoreGallery,
  newsHasMore = false,
  loadingMoreNews = false,
  onLoadMoreNews,
  jobsHasMore = false,
  loadingMoreJobs = false,
  onLoadMoreJobs,
  setNews,
  setJobs,
  setBanners,
  setGallery,
  setLeadership,
  setHeroSlides,
  setFeaturedVideos,
}) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const hasRefreshedOnOpenRef = useRef(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(PUBLIC_STATIC_MODE ? 'messages' : 'hero');

  // Toast & confirmation modal
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [confirmModal, setConfirmModal] = useState<ConfirmModalConfig | null>(null);

  // Cloudinary config & single-image upload state
  const [cloudinaryConfig, setCloudinaryConfig] = useState<CloudinaryConfig>(() =>
    getStoredCloudinaryConfig()
  );
  const [showCloudinaryConfig, setShowCloudinaryConfig] = useState(false);
  const [uploadingStatus, setUploadingStatus] = useState('');

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastType(type);
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAuthUser(null);
        setIsAuthenticated(false);
        setUnreadCount(0);
        setAuthLoading(false);
        return;
      }

      if (!user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
        setLoginError(
          `Access denied. Only verified school administrator accounts (${ADMIN_EMAILS.join(' or ')}) may sign in.`
        );
        setAuthUser(null);
        setIsAuthenticated(false);
        setUnreadCount(0);
        setAuthLoading(false);
        try {
          await signOut(auth);
        } catch {
          // ignore
        }
        return;
      }

      try {
        await user.getIdToken();
      } catch {
        // Proceed with existing token; Firestore rules enforce validity
      }

      setLoginError(null);
      setAuthUser(user);
      setIsAuthenticated(true);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      hasRefreshedOnOpenRef.current = false;
      return;
    }
    // In static mode, do not read all 7 public collections when opening Inquiries only.
    if (PUBLIC_STATIC_MODE && activeTab === 'messages') {
      return;
    }
    if (
      isAuthenticated &&
      auth.currentUser?.emailVerified &&
      isAuthorizedAdminEmail(auth.currentUser.email) &&
      !hasRefreshedOnOpenRef.current
    ) {
      hasRefreshedOnOpenRef.current = true;
      onRefreshData(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isAuthenticated, activeTab]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setLoginError(null);
    setAuthSubmitting(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const user = credential.user;
      if (!user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
        await signOut(auth);
        setLoginError(
          `Access denied. Only ${ADMIN_EMAILS.join(' and ')} are authorized administrators.`
        );
      }
    } catch (err: any) {
      const code = err?.code as string | undefined;
      console.error('Google sign-in error:', code || err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setLoginError(
          `This domain (${window.location.hostname}) is not authorized for Google Sign-In yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setLoginError(
          'Sign-in popup was blocked by the browser. Please allow popups for this site and try again.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setLoginError(
          'Google Sign-In is disabled in Firebase Authentication. Enable the Google provider in Firebase Console.'
        );
      } else if (code === 'auth/invalid-api-key' || code === 'auth/configuration-not-found') {
        setLoginError(
          'Firebase Authentication configuration is invalid or missing. Verify your hosted config matches Firebase project forward-falcon-w9v0l.'
        );
      } else {
        setLoginError(
          `Google sign-in failed${code ? ` (${code})` : ''}. Please try again.`
        );
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setIsAuthenticated(false);
    setAuthUser(null);
    setUnreadCount(0);
    setLoginError(null);
  };

  const handleSaveCloudinarySettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudinaryConfig.cloudName.trim()) {
      showToast('Please enter your Cloudinary Cloud Name.', 'error');
      return;
    }
    saveCloudinaryConfig(cloudinaryConfig);
    setShowCloudinaryConfig(false);
    showToast('Cloudinary settings saved successfully!');
  };

  const uploadImage = async (file: File, setUrl: (url: string) => void) => {
    if (file.size > 15 * 1024 * 1024) {
      showToast('Please select an image smaller than 15MB.', 'error');
      return;
    }
    setUploadingStatus(`Uploading "${file.name}"...`);
    try {
      const res = await uploadToCloudinary(file, cloudinaryConfig.cloudName, cloudinaryConfig.uploadPreset);
      setUrl(res.url);
      showToast('Photo uploaded to Cloudinary CDN!');
    } catch (err: any) {
      showToast(`Upload failed: ${err.message}`, 'error');
    } finally {
      setUploadingStatus('');
    }
  };

  const handleConfirmDeleteEnquiry = (_id: string, onConfirm: () => Promise<void>) => {
    setConfirmModal({
      title: 'Delete Parent Enquiry',
      message: 'Are you sure you want to permanently delete this parent enquiry?',
      actionLabel: 'Yes, Delete Enquiry',
      onConfirm,
    });
  };

  const handleExportStaticSnapshot = () => {
    if (PUBLIC_STATIC_MODE && !adminLoadedLive) {
      if (!hasRefreshedOnOpenRef.current) {
        hasRefreshedOnOpenRef.current = true;
        onRefreshData(false);
      }
      showToast('Loading live Firestore content first — click Export Static JSON again once loaded.', 'error');
      return;
    }
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        news,
        jobs,
        banners,
        gallery,
        leadership,
        heroSlides,
        featuredVideos,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'staticSnapshot.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Downloaded staticSnapshot.json — place it in src/data/staticSnapshot.json to update public pages.');
    } catch (err) {
      console.error('Snapshot export failed:', err);
      showToast('Could not export static snapshot.', 'error');
    }
  };

  const tabClass = (tab: AdminTab) =>
    `flex items-center space-x-2 px-4 py-2.5 rounded-xl transition-colors whitespace-nowrap ${
      activeTab === tab
        ? 'bg-emerald-600 text-white'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-[120] px-6 py-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm shadow-md flex items-center space-x-2 border ${
            toastType === 'error'
              ? 'bg-red-600 border-red-400'
              : 'bg-emerald-600 border-emerald-400'
          }`}
        >
          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-md">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-red-500/40 rounded-3xl p-6 space-y-5 shadow-md">
            <div className="flex items-center space-x-3 text-red-600 dark:text-red-400">
              <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/20 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {confirmModal.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  Please confirm this action
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-300 dark:border-slate-800">
              {confirmModal.message}
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  await action();
                }}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold"
              >
                {confirmModal.actionLabel || 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-5xl w-full bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-md space-y-6 relative max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-300 dark:border-slate-800 pb-4">
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-xl text-slate-900 dark:text-white">
                School Admin Console
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                St. Teresa Gatura Girls Senior School • Content &amp; Parent Enquiry Desk
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {isAuthenticated && (
              <>
                <button
                  type="button"
                  onClick={handleExportStaticSnapshot}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20"
                  title="Download current loaded content as src/data/staticSnapshot.json"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden lg:inline">Export Static JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCloudinaryConfig(!showCloudinaryConfig)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                    cloudinaryConfig.cloudName
                      ? 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400 hover:bg-blue-500/20'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                  }`}
                  title="Cloudinary Photo Storage Settings"
                >
                  <Cloud className="w-4 h-4" />
                  <span className="hidden sm:inline">Cloudinary CDN</span>
                </button>
                {authUser?.email && (
                  <span className="hidden md:inline-block px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 text-[11px] font-semibold">
                    {authUser.email}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center space-x-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-500/20 text-slate-700 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 text-xs font-semibold"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              aria-label="Close Admin Console"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate — Google Sign-In Only */}
        {authLoading ? (
          <div className="py-16 flex flex-col items-center justify-center space-y-3 text-slate-600 dark:text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
            <p className="text-xs font-semibold">Verifying administrator session...</p>
          </div>
        ) : !isAuthenticated ? (
          <div className="max-w-md mx-auto py-10 space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h4 className="text-2xl font-bold text-slate-900 dark:text-white">
                Administrator Sign-In
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Access is restricted strictly to the two verified school administrator Google accounts.
              </p>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs text-center font-medium">
                {loginError}
              </div>
            )}

            <button
              type="button"
              disabled={authSubmitting}
              onClick={handleGoogleLogin}
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow-sm flex items-center justify-center space-x-2 transition-colors disabled:opacity-60"
            >
              {authSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>{authSubmitting ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {PUBLIC_STATIC_MODE && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-medium">
                <strong>Static Surge Mode is ON:</strong> Public visitors cause zero Firestore reads or writes. To publish live edits from the content tabs publicly, click <strong>Export Static JSON</strong> and replace <code>src/data/staticSnapshot.json</code> (or set <code>PUBLIC_STATIC_MODE = false</code> in <code>src/config/dataMode.ts</code>).
              </div>
            )}
            {uploadingStatus && (
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{uploadingStatus}</span>
              </div>
            )}

            {/* Cloudinary Settings Panel */}
            {(showCloudinaryConfig || !cloudinaryConfig.cloudName) && (
              <div className="p-5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-500/30 space-y-4">
                <div className="flex items-center justify-between border-b border-blue-200 dark:border-blue-500/20 pb-3">
                  <div className="flex items-center space-x-2">
                    <Cloud className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      Cloudinary Image CDN Settings
                    </h4>
                  </div>
                  {cloudinaryConfig.cloudName && (
                    <button
                      type="button"
                      onClick={() => setShowCloudinaryConfig(false)}
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <form
                  onSubmit={handleSaveCloudinarySettings}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-4"
                >
                  <div className="sm:col-span-5 space-y-1">
                    <label className="text-xs font-bold text-blue-900 dark:text-blue-200">
                      Cloud Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. gaturagirls"
                      value={cloudinaryConfig.cloudName}
                      onChange={(e) =>
                        setCloudinaryConfig({ ...cloudinaryConfig, cloudName: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-blue-300 dark:border-blue-500/30 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-xs font-bold text-blue-900 dark:text-blue-200">
                      Unsigned Upload Preset
                    </label>
                    <input
                      type="text"
                      placeholder="ml_default or school_gallery"
                      value={cloudinaryConfig.uploadPreset}
                      onChange={(e) =>
                        setCloudinaryConfig({ ...cloudinaryConfig, uploadPreset: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-blue-300 dark:border-blue-500/30 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center space-x-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Save Settings</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex items-center space-x-2 border-b border-slate-300 dark:border-slate-800 pb-3 overflow-x-auto text-xs font-bold">
              <button type="button" onClick={() => setActiveTab('hero')} className={tabClass('hero')}>
                <Camera className="w-4 h-4" />
                <span>Hero ({heroSlides.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('videos')}
                className={tabClass('videos')}
              >
                <Film className="w-4 h-4" />
                <span>Videos ({featuredVideos.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('leadership')}
                className={tabClass('leadership')}
              >
                <Users className="w-4 h-4" />
                <span>Leadership ({leadership.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('gallery')}
                className={tabClass('gallery')}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Gallery ({galleryCount ?? gallery.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('banners')}
                className={tabClass('banners')}
              >
                <Megaphone className="w-4 h-4" />
                <span>Banners ({banners.length})</span>
              </button>
              <button type="button" onClick={() => setActiveTab('news')} className={tabClass('news')}>
                <Newspaper className="w-4 h-4" />
                <span>News ({newsCount ?? news.length})</span>
              </button>
              <button type="button" onClick={() => setActiveTab('jobs')} className={tabClass('jobs')}>
                <Briefcase className="w-4 h-4" />
                <span>Careers ({jobsCount ?? jobs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('messages')}
                className={tabClass('messages')}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Inquiries</span>
                {unreadCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold leading-none ${
                      activeTab === 'messages'
                        ? 'bg-white text-emerald-700'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('traffic')}
                className={tabClass('traffic')}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Traffic</span>
              </button>
            </div>

            {/* Active Tab Body */}
            {activeTab === 'hero' && (
              <HeroTab
                heroSlides={heroSlides}
                setHeroSlides={setHeroSlides}
                uploadImage={uploadImage}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'videos' && (
              <VideosTab
                featuredVideos={featuredVideos}
                setFeaturedVideos={setFeaturedVideos}
                uploadImage={uploadImage}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'leadership' && (
              <LeadershipTab
                leadership={leadership}
                setLeadership={setLeadership}
                uploadImage={uploadImage}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'gallery' && (
              <GalleryTab
                gallery={gallery}
                totalCount={galleryCount}
                hasMore={galleryHasMore}
                loadingMore={loadingMoreGallery}
                onLoadMore={onLoadMoreGallery}
                setGallery={setGallery}
                cloudinaryConfig={cloudinaryConfig}
                uploadImage={uploadImage}
                onRefreshData={onRefreshData}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'banners' && (
              <BannersTab
                key={authUser?.uid || 'signed-out'}
                banners={banners}
                setBanners={setBanners}
                uploadImage={uploadImage}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'news' && (
              <NewsTab
                news={news}
                totalCount={newsCount}
                hasMore={newsHasMore}
                loadingMore={loadingMoreNews}
                onLoadMore={onLoadMoreNews}
                setNews={setNews}
                uploadImage={uploadImage}
                onRefreshData={onRefreshData}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'jobs' && (
              <JobsTab
                jobs={jobs}
                totalCount={jobsCount}
                hasMore={jobsHasMore}
                loadingMore={loadingMoreJobs}
                onLoadMore={onLoadMoreJobs}
                setJobs={setJobs}
                onRefreshData={onRefreshData}
                showToast={showToast}
                confirmAction={setConfirmModal}
              />
            )}
            {activeTab === 'messages' && (
              <EnquiryDesk
                key={authUser?.uid || 'signed-out'}
                onUnreadCountChange={setUnreadCount}
                showToast={showToast}
                onConfirmDelete={handleConfirmDeleteEnquiry}
              />
            )}
            {activeTab === 'traffic' && (
              <TrafficTab
                unreadCount={unreadCount}
                newsTotal={newsCount ?? news.length}
                jobsTotal={jobsCount ?? jobs.length}
                galleryTotal={galleryCount ?? gallery.length}
                videosTotal={featuredVideos.length}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
