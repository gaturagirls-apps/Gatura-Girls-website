import React, { useState } from 'react';
import { NewsItem } from '../../types';
import { newsService } from '../../services/firebaseService';
import { NEWS_CATEGORIES } from '../../utils/validation';
import { ConfirmFn, ToastFn, UploadImageFn } from './shared';
import { Plus, Trash2, Edit, Cloud, Upload, Loader2, X } from 'lucide-react';

interface NewsTabProps {
  news: NewsItem[];
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  setNews?: React.Dispatch<React.SetStateAction<NewsItem[]>>;
  uploadImage: UploadImageFn;
  onRefreshData: (force?: boolean) => void;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

const EMPTY_NEWS = {
  title: '',
  excerpt: '',
  content: '',
  category: 'Academics' as NewsItem['category'],
  imageUrl: '',
};

export const NewsTab: React.FC<NewsTabProps> = ({
  news,
  totalCount,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  setNews,
  uploadImage,
  onRefreshData,
  showToast,
  confirmAction,
}) => {
  const [form, setForm] = useState(EMPTY_NEWS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setForm(EMPTY_NEWS);
    setEditingId(null);
    setEditingDate('');
  };

  const handleEdit = (item: NewsItem) => {
    setEditingId(item.id);
    setEditingDate(item.date || '');
    setForm({
      title: item.title || '',
      excerpt: item.excerpt || '',
      content: item.content || '',
      category: item.category || 'Academics',
      imageUrl: item.imageUrl || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const dateStr =
      editingDate ||
      new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const payload = {
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      category: form.category,
      imageUrl: form.imageUrl.trim(),
      date: dateStr,
    };

    try {
      if (editingId) {
        await newsService.update(editingId, payload);
        if (setNews) {
          setNews((prev) =>
            prev.map((n) => (n.id === editingId ? { ...n, ...payload } : n))
          );
        }
        showToast('News article updated!');
      } else {
        const id = await newsService.create(payload);
        if (setNews) {
          setNews((prev) => [{ id, ...payload }, ...prev]);
        }
        onRefreshData(true);
        showToast('News article & photo published!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save news article:', err);
      showToast('Could not save news article to Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'Delete News Article',
      message: 'Are you sure you want to delete this news article from the noticeboard?',
      actionLabel: 'Yes, Delete Article',
      onConfirm: async () => {
        try {
          await newsService.delete(id);
          if (setNews) setNews((prev) => prev.filter((n) => n.id !== id));
          if (editingId === id) resetForm();
          onRefreshData(true);
          showToast('News article deleted.');
        } catch (err) {
          console.error('Failed to delete news article:', err);
          showToast('Could not delete news article from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Remove All News Posts',
      message: 'Are you sure you want to delete ALL news articles?',
      actionLabel: 'Yes, Clear All News Posts',
      onConfirm: async () => {
        try {
          await newsService.clearAll();
          if (setNews) setNews([]);
          resetForm();
          onRefreshData(true);
          showToast('All news articles cleared.');
        } catch (err) {
          console.error('Error clearing news docs:', err);
          showToast('Failed to clear news articles.', 'error');
        }
      },
    });
  };

  const displayTotal = typeof totalCount === 'number' ? totalCount : news.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Edit News Article' : 'Publish News Article'}</span>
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
            placeholder="Headline / Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <select
            value={form.category}
            onChange={(e) =>
              setForm({ ...form, category: e.target.value as NewsItem['category'] })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          >
            {NEWS_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Cover Image (Optional)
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
            required
            placeholder="Short Summary / Excerpt"
            value={form.excerpt}
            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <textarea
            rows={4}
            required
            placeholder="Full Article Content"
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none resize-none"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center space-x-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingId ? 'Update News Article' : 'Publish News Article'}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[560px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            Published Articles (Showing {news.length} of {displayTotal})
          </h4>
          {news.length > 0 && (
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

        {news.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            No news articles published yet.
          </div>
        ) : (
          news.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold uppercase">
                    {item.category}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{item.date}</span>
                </div>
                <h5 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h5>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {item.excerpt}
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(item)}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                  title="Edit Article"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="p-2 rounded-xl bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                  title="Delete Article"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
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
              <span>{loadingMore ? 'Loading more...' : 'Load Older Articles'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
