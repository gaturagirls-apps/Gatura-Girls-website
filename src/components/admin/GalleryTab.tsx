import React, { useState } from 'react';
import { GalleryItem } from '../../types';
import { galleryService } from '../../services/firebaseService';
import { GALLERY_CATEGORIES } from '../../utils/validation';
import { CloudinaryConfig, uploadToCloudinary } from '../../utils/cloudinary';
import { ConfirmFn, ToastFn, UploadImageFn } from './shared';
import { Plus, Trash2, Edit, Cloud, Upload, CloudUpload, Loader2, X } from 'lucide-react';

interface GalleryTabProps {
  gallery: GalleryItem[];
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  setGallery?: React.Dispatch<React.SetStateAction<GalleryItem[]>>;
  cloudinaryConfig: CloudinaryConfig;
  uploadImage: UploadImageFn;
  onRefreshData: (force?: boolean) => void;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

const EMPTY_GALLERY = {
  title: '',
  category: 'Academics' as GalleryItem['category'],
  imageUrl: '',
  caption: '',
};

export const GalleryTab: React.FC<GalleryTabProps> = ({
  gallery,
  totalCount,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  setGallery,
  cloudinaryConfig,
  uploadImage,
  onRefreshData,
  showToast,
  confirmAction,
}) => {
  const [form, setForm] = useState(EMPTY_GALLERY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchStatus, setBatchStatus] = useState('');

  const resetForm = () => {
    setForm(EMPTY_GALLERY);
    setEditingId(null);
  };

  const handleEdit = (item: GalleryItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      category: item.category || 'Academics',
      imageUrl: item.imageUrl || '',
      caption: item.caption || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      showToast('Please upload an image file or provide an image URL.', 'error');
      return;
    }

    setSaving(true);
    const payload = {
      title: form.title.trim(),
      category: form.category,
      imageUrl: form.imageUrl.trim(),
      caption: form.caption.trim(),
    };

    try {
      if (editingId) {
        await galleryService.update(editingId, payload);
        if (setGallery) {
          setGallery((prev) =>
            prev.map((g) => (g.id === editingId ? { ...g, ...payload } : g))
          );
        }
        showToast('Gallery photo details updated successfully!');
      } else {
        const id = await galleryService.create(payload);
        if (setGallery) {
          setGallery((prev) => [{ id, ...payload }, ...prev]);
        }
        onRefreshData(true);
        showToast('Photo added to campus gallery!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save gallery photo:', err);
      showToast('Could not save gallery photo to Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBatchUploading(true);

    const fileList: File[] = Array.from(files);
    const itemsToCreate: Array<{ title: string; category: string; imageUrl: string; caption: string }> = [];
    const dateLabel = new Date().toLocaleDateString();

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setBatchStatus(`Uploading photo ${i + 1} of ${fileList.length}: "${file.name}"...`);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      const formattedTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
      try {
        const res = await uploadToCloudinary(file, cloudinaryConfig.cloudName, cloudinaryConfig.uploadPreset);
        itemsToCreate.push({
          title: formattedTitle,
          category: form.category || 'Academics',
          imageUrl: res.url,
          caption: `School Gallery • ${dateLabel}`,
        });
      } catch (err: any) {
        showToast(`Error uploading ${file.name}: ${err.message}`, 'error');
      }
    }

    let savedCount = 0;
    if (itemsToCreate.length > 0) {
      setBatchStatus(`Saving ${itemsToCreate.length} photo(s) to database...`);
      try {
        const ids = await galleryService.batchCreate(itemsToCreate);
        savedCount = ids.length;
      } catch (err) {
        console.error('Batch gallery write failed:', err);
        showToast('Photos uploaded to CDN, but saving them to the database failed.', 'error');
      }
    }

    setBatchUploading(false);
    setBatchStatus('');
    e.target.value = '';
    if (savedCount > 0) {
      onRefreshData(true);
      showToast(`Batch Upload Complete! Added ${savedCount} photo(s) to gallery.`);
    }
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'Delete Gallery Photo',
      message: 'Are you sure you want to remove this photo from the campus gallery?',
      actionLabel: 'Yes, Delete Photo',
      onConfirm: async () => {
        try {
          await galleryService.delete(id);
          if (setGallery) setGallery((prev) => prev.filter((g) => g.id !== id));
          if (editingId === id) resetForm();
          onRefreshData(true);
          showToast('Gallery photo deleted.');
        } catch (err) {
          console.error('Failed to delete gallery photo:', err);
          showToast('Could not delete gallery photo from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Wipe All Campus Gallery Photos',
      message: 'Are you sure you want to delete ALL photos in the Campus Gallery to start completely fresh?',
      actionLabel: 'Yes, Clear All Gallery Photos',
      onConfirm: async () => {
        try {
          await galleryService.clearAll();
          if (setGallery) setGallery([]);
          resetForm();
          onRefreshData(true);
          showToast('All gallery photos have been cleared.');
        } catch (err) {
          console.error('Error clearing gallery docs:', err);
          showToast('Failed to clear gallery photos.', 'error');
        }
      },
    });
  };

  const displayTotal = typeof totalCount === 'number' ? totalCount : gallery.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-4">
        <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
              <Plus className="w-4 h-4" />
              <span>{editingId ? 'Edit Gallery Photo' : 'Add Gallery Photo'}</span>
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
              placeholder="Photo Title (e.g. Modern Chemistry Lab)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />

            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as GalleryItem['category'] })
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            >
              {GALLERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="space-y-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                Upload Image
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
                placeholder="OR Photo Link URL (https://...)"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
              />

              {form.imageUrl && (
                <div className="mt-2 h-28 rounded-xl overflow-hidden border border-emerald-500/50 relative">
                  <img loading="lazy" src={form.imageUrl} alt="Preview" className="w-full h-full object-cover" />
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

            <input
              type="text"
              placeholder="Caption / Short Description"
              value={form.caption}
              onChange={(e) => setForm({ ...form, caption: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center space-x-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingId ? 'Update Photo Details' : 'Add Photo to Gallery'}</span>
            </button>
          </form>
        </div>

        {/* Atomic Batch Upload */}
        <div className="p-5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-500/30 space-y-3">
          <div className="flex items-center space-x-2 text-blue-800 dark:text-blue-300">
            <CloudUpload className="w-5 h-5" />
            <h5 className="font-bold text-xs uppercase tracking-wider">Bulk Photo Upload</h5>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Uploads multiple photos to Cloudinary under <strong>{form.category}</strong> and saves all records in one atomic Firestore batch.
          </p>
          <label className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
            {batchUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <CloudUpload className="w-4 h-4" />
                <span>Select Multiple Photos</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={batchUploading}
              onChange={handleBatchUpload}
              className="hidden"
            />
          </label>
          {batchStatus && (
            <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
              {batchStatus}
            </p>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[640px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            Gallery Photos (Showing {gallery.length} of {displayTotal})
          </h4>
          {gallery.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-[11px] font-bold transition-colors flex items-center space-x-1 border border-red-500/30"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear All</span>
            </button>
          )}
        </div>

        {gallery.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            No custom gallery photos in Firestore yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800"
              >
                <div className="relative h-32">
                  <img
                    loading="lazy"
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/75 text-emerald-300 text-[10px] font-bold">
                    {item.category}
                  </span>
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </h5>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {item.caption || 'No caption'}
                    </p>
                  </div>
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                      title="Edit Photo"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                      title="Delete Photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {hasMore && onLoadMore && (
          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={onLoadMore}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{loadingMore ? 'Loading more...' : 'Load More Photos'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
