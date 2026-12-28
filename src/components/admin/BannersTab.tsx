import React, { useState, useEffect, useCallback } from 'react';
import { BannerAd } from '../../types';
import { auth } from '../../firebase';
import { bannersService } from '../../services/firebaseService';
import { isAuthorizedAdminEmail } from '../../utils/validation';
import { ConfirmFn, ToastFn, UploadImageFn } from './shared';
import { Plus, Trash2, Edit, Cloud, Upload, Loader2, X, Eye, EyeOff, RefreshCw } from 'lucide-react';

interface BannersTabProps {
  banners: BannerAd[];
  setBanners?: React.Dispatch<React.SetStateAction<BannerAd[]>>;
  uploadImage: UploadImageFn;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

const EMPTY_BANNER = {
  title: '',
  subtitle: '',
  imageUrl: '',
  ctaText: 'Explore Pathways',
  ctaLink: '#about',
  active: true,
  order: 1,
};

export const BannersTab: React.FC<BannersTabProps> = ({
  banners,
  setBanners,
  uploadImage,
  showToast,
  confirmAction,
}) => {
  // Admin sees ALL banners (active and inactive); public homepage only receives active banners
  const [adminBanners, setAdminBanners] = useState<BannerAd[]>(banners);
  const [loadingList, setLoadingList] = useState(false);
  const [form, setForm] = useState(EMPTY_BANNER);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadAllBanners = useCallback(async () => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
      setAdminBanners(banners);
      return;
    }
    setLoadingList(true);
    try {
      await user.getIdToken();
      const page = await bannersService.fetchPage<BannerAd>({
        pageSize: 50,
        orderByField: 'order',
        orderDirection: 'asc',
      });
      setAdminBanners(page.items);
    } catch (err) {
      console.warn('Could not load all admin banners:', err);
      setAdminBanners(banners);
    } finally {
      setLoadingList(false);
    }
  }, [banners]);

  useEffect(() => {
    loadAllBanners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncPublicActiveBanners = (nextList: BannerAd[]) => {
    if (setBanners) {
      setBanners(nextList.filter((b) => b.active).sort((a, b) => (a.order || 0) - (b.order || 0)));
    }
  };

  const resetForm = () => {
    setForm({ ...EMPTY_BANNER, order: adminBanners.length + 1 });
    setEditingId(null);
  };

  const handleEdit = (banner: BannerAd) => {
    setEditingId(banner.id);
    setForm({
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      imageUrl: banner.imageUrl || '',
      ctaText: banner.ctaText || 'Explore Pathways',
      ctaLink: banner.ctaLink || '#about',
      active: Boolean(banner.active),
      order: banner.order || 1,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      showToast('Please select or paste a banner image URL.', 'error');
      return;
    }

    setSaving(true);
    const payload = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      imageUrl: form.imageUrl.trim(),
      ctaText: form.ctaText.trim(),
      ctaLink: form.ctaLink.trim(),
      active: Boolean(form.active),
      order: Number(form.order) > 0 ? Number(form.order) : adminBanners.length + 1,
    };

    try {
      if (editingId) {
        await bannersService.update(editingId, payload);
        const next = adminBanners.map((b) => (b.id === editingId ? { ...b, ...payload } : b));
        setAdminBanners(next);
        syncPublicActiveBanners(next);
        showToast('Promotional banner updated!');
      } else {
        const id = await bannersService.create(payload);
        const next = [...adminBanners, { id, ...payload }];
        setAdminBanners(next);
        syncPublicActiveBanners(next);
        showToast('Promotional banner added!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save banner:', err);
      showToast('Could not save banner to Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: BannerAd) => {
    const nextActive = !banner.active;
    setTogglingId(banner.id);
    try {
      await bannersService.update(banner.id, { active: nextActive });
      const next = adminBanners.map((b) =>
        b.id === banner.id ? { ...b, active: nextActive } : b
      );
      setAdminBanners(next);
      syncPublicActiveBanners(next);
      showToast(nextActive ? 'Banner activated on homepage.' : 'Banner hidden from homepage.');
    } catch (err) {
      console.error('Failed to toggle banner status:', err);
      showToast('Could not update banner visibility.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'Remove Promotional Banner',
      message: 'Are you sure you want to delete this promotional banner?',
      actionLabel: 'Yes, Remove Banner',
      onConfirm: async () => {
        try {
          await bannersService.delete(id);
          const next = adminBanners.filter((b) => b.id !== id);
          setAdminBanners(next);
          syncPublicActiveBanners(next);
          if (editingId === id) resetForm();
          showToast('Promotional banner removed.');
        } catch (err) {
          console.error('Failed to delete banner:', err);
          showToast('Could not delete banner from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Remove All Promotional Banners',
      message: 'Are you sure you want to delete ALL promotional banners?',
      actionLabel: 'Yes, Clear All Banners',
      onConfirm: async () => {
        try {
          await bannersService.clearAll();
          setAdminBanners([]);
          syncPublicActiveBanners([]);
          resetForm();
          showToast('All banners cleared.');
        } catch (err) {
          console.error('Error clearing banner docs:', err);
          showToast('Failed to clear banners.', 'error');
        }
      },
    });
  };

  const sorted = [...adminBanners].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Edit Banner' : 'Add Promotional Banner'}</span>
          </h4>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Banner Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <input
            type="text"
            placeholder="Subtitle"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="CTA Button Text"
              value={form.ctaText}
              onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              placeholder="CTA Link (#about)"
              value={form.ctaLink}
              onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, active: !form.active })}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors ${
                form.active
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-400'
                  : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              {form.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{form.active ? 'Visible (Active)' : 'Hidden (Draft)'}</span>
            </button>
            <input
              type="number"
              min={1}
              title="Display Order"
              placeholder="Order"
              value={form.order}
              onChange={(e) => setForm({ ...form, order: parseInt(e.target.value, 10) || 1 })}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Banner Image
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-blue-500/10 border border-blue-500/30 hover:bg-blue-500/20 rounded-xl cursor-pointer text-xs font-bold text-blue-700 dark:text-blue-400">
                <Cloud className="w-4 h-4" />
                <span>Cloudinary</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      uploadImage(file, (url) => setForm((prev) => ({ ...prev, imageUrl: url })));
                  }}
                  className="hidden"
                />
              </label>

              <label className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 rounded-xl cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Local File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      uploadImage(file, (url) => setForm((prev) => ({ ...prev, imageUrl: url })));
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <input
              type="url"
              placeholder="OR Image URL"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />

            {form.imageUrl && (
              <div className="mt-2 h-24 rounded-xl overflow-hidden border border-emerald-500/50 relative">
                <img loading="lazy" src={form.imageUrl} alt="Banner preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                  className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/80 text-red-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center space-x-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingId ? 'Update Banner' : 'Publish Banner'}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[540px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            All Banners ({sorted.length})
          </h4>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={loadAllBanners}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold flex items-center space-x-1"
            >
              <RefreshCw className={`w-3 h-3 ${loadingList ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {sorted.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-[11px] font-bold transition-colors flex items-center space-x-1 border border-red-500/30"
              >
                <Trash2 className="w-3 h-3" />
                <span>Remove All</span>
              </button>
            )}
          </div>
        </div>

        {sorted.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            No promotional banners added yet.
          </div>
        ) : (
          sorted.map((banner) => (
            <div
              key={banner.id}
              className={`p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border flex items-center space-x-4 ${
                banner.active
                  ? 'border-emerald-500/40'
                  : 'border-slate-300 dark:border-slate-800 opacity-75'
              }`}
            >
              <img
                loading="lazy"
                src={banner.imageUrl}
                alt={banner.title}
                className="w-24 h-14 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-800"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      banner.active
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {banner.active ? 'Active' : 'Hidden'}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                    #{banner.order || 1}
                  </span>
                </div>
                <h5 className="text-xs font-bold truncate text-slate-900 dark:text-white">
                  {banner.title}
                </h5>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {banner.subtitle}
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  disabled={togglingId === banner.id}
                  onClick={() => handleToggleActive(banner)}
                  className={`px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center space-x-1 transition-colors ${
                    banner.active
                      ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                  }`}
                  title={banner.active ? 'Hide from homepage' : 'Show on homepage'}
                >
                  {banner.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{banner.active ? 'Hide' : 'Show'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEdit(banner)}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                  title="Edit Banner"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(banner.id)}
                  className="p-2 rounded-xl bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                  title="Delete Banner"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
