import React, { useState } from 'react';
import { HeroSlide } from '../../types';
import { heroSlidesService } from '../../services/firebaseService';
import { ConfirmFn, ToastFn, UploadImageFn } from './shared';
import { Plus, Trash2, Edit, Upload, Cloud, X, Loader2 } from 'lucide-react';

interface HeroTabProps {
  heroSlides: HeroSlide[];
  setHeroSlides?: React.Dispatch<React.SetStateAction<HeroSlide[]>>;
  uploadImage: UploadImageFn;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

const EMPTY_FORM = { title: '', subtitle: '', tag: 'Senior Secondary', image: '', order: 1 };

export const HeroTab: React.FC<HeroTabProps> = ({
  heroSlides,
  setHeroSlides,
  uploadImage,
  showToast,
  confirmAction,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setForm({ ...EMPTY_FORM, order: heroSlides.length + 1 });
    setEditingId(null);
  };

  const handleEdit = (slide: HeroSlide) => {
    setEditingId(slide.id);
    setForm({
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      tag: slide.tag || 'Senior Secondary',
      image: slide.image || '',
      order: slide.order || 1,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.image.trim()) {
      showToast('Please upload an image or provide an image URL for the hero slide.', 'error');
      return;
    }

    setSaving(true);
    const payload = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      tag: form.tag.trim() || 'Senior Secondary',
      image: form.image.trim(),
      order: Number(form.order) > 0 ? Number(form.order) : heroSlides.length + 1,
    };

    try {
      if (editingId) {
        await heroSlidesService.update(editingId, payload);
        if (setHeroSlides) {
          setHeroSlides((prev) =>
            prev.map((h) => (h.id === editingId ? { ...h, ...payload } : h))
          );
        }
        showToast('Hero slide updated successfully!');
      } else {
        const id = await heroSlidesService.create(payload);
        if (setHeroSlides) {
          setHeroSlides((prev) => [...prev, { id, ...payload }]);
        }
        showToast('New Hero photo slide published successfully!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save hero slide:', err);
      showToast('Could not save hero slide. Please confirm you are signed in as an authorized admin.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'Delete Hero Slide Photo',
      message: 'Are you sure you want to delete this Hero photo slide from the website?',
      actionLabel: 'Yes, Delete Slide',
      onConfirm: async () => {
        try {
          await heroSlidesService.delete(id);
          if (setHeroSlides) setHeroSlides((prev) => prev.filter((h) => h.id !== id));
          if (editingId === id) resetForm();
          showToast('Hero slide deleted successfully.');
        } catch (err) {
          console.error('Failed to delete hero slide:', err);
          showToast('Could not delete hero slide from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Remove All Hero Photo Slides',
      message: 'Are you sure you want to delete ALL Hero photos?',
      actionLabel: 'Yes, Clear All Hero Slides',
      onConfirm: async () => {
        try {
          await heroSlidesService.clearAll();
          if (setHeroSlides) setHeroSlides([]);
          resetForm();
          showToast('All hero slides cleared.');
        } catch (err) {
          console.error('Error clearing hero docs:', err);
          showToast('Failed to clear hero slides.', 'error');
        }
      },
    });
  };

  const sortedSlides = [...heroSlides].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Edit Hero Slide' : 'Add Hero Slide Photo'}</span>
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
            placeholder="Slide Title (e.g. Modern Science & Robotics Lab)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <input
            type="text"
            required
            placeholder="Subtitle / Caption"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Tag (e.g. Grade 10 STEM)"
              value={form.tag}
              onChange={(e) => setForm({ ...form, tag: e.target.value })}
              className="col-span-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="number"
              min={1}
              placeholder="Order"
              title="Display Order"
              value={form.order}
              onChange={(e) => setForm({ ...form, order: parseInt(e.target.value, 10) || 1 })}
              className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Upload Slide Photo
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
                    if (file) uploadImage(file, (url) => setForm((prev) => ({ ...prev, image: url })));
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
                    if (file) uploadImage(file, (url) => setForm((prev) => ({ ...prev, image: url })));
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <input
              type="url"
              placeholder="OR Image URL (https://...)"
              value={form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />

            {form.image && (
              <div className="mt-2 h-24 rounded-xl overflow-hidden border border-emerald-500/50 relative">
                <img loading="lazy" src={form.image} alt="Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, image: '' }))}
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
            <span>{editingId ? 'Update Hero Slide' : 'Publish Hero Slide Photo'}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[540px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            Active Hero Slides ({sortedSlides.length})
          </h4>
          {sortedSlides.length > 0 && (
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

        {sortedSlides.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            No custom hero slides yet. The website currently displays the built-in campus photos.
          </div>
        ) : (
          sortedSlides.map((slide) => (
            <div
              key={slide.id}
              className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 flex items-center space-x-4"
            >
              <img
                loading="lazy"
                src={slide.image}
                alt={slide.title}
                className="w-24 h-16 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-800"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold uppercase">
                    {slide.tag}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                    #{slide.order || 1}
                  </span>
                </div>
                <h5 className="text-xs font-bold truncate text-slate-900 dark:text-white">
                  {slide.title}
                </h5>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {slide.subtitle}
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(slide)}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                  title="Edit Hero Slide"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(slide.id)}
                  className="p-2 rounded-xl bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                  title="Delete Hero Slide"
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
