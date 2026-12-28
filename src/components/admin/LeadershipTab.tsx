import React, { useState } from 'react';
import { LeadershipProfile } from '../../types';
import { leadershipService } from '../../services/firebaseService';
import { ConfirmFn, ToastFn, UploadImageFn } from './shared';
import { UserPlus, Trash2, Edit, Cloud, Upload, Loader2, X } from 'lucide-react';

interface LeadershipTabProps {
  leadership: LeadershipProfile[];
  setLeadership?: React.Dispatch<React.SetStateAction<LeadershipProfile[]>>;
  uploadImage: UploadImageFn;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

const EMPTY_LEADER = { name: '', role: '', title: '', bio: '', quote: '', imageUrl: '', order: 1 };

export const LeadershipTab: React.FC<LeadershipTabProps> = ({
  leadership,
  setLeadership,
  uploadImage,
  showToast,
  confirmAction,
}) => {
  const [form, setForm] = useState(EMPTY_LEADER);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setForm({ ...EMPTY_LEADER, order: leadership.length + 1 });
    setEditingId(null);
  };

  const handleEdit = (leader: LeadershipProfile) => {
    setEditingId(leader.id);
    setForm({
      name: leader.name || '',
      role: leader.role || '',
      title: leader.title || '',
      bio: leader.bio || '',
      quote: leader.quote || '',
      imageUrl: leader.imageUrl || '',
      order: leader.order || 1,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      showToast('Please upload a profile photo or enter a photo URL.', 'error');
      return;
    }

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      role: form.role.trim(),
      title: form.title.trim(),
      bio: form.bio.trim(),
      quote: form.quote.trim(),
      imageUrl: form.imageUrl.trim(),
      order: Number(form.order) > 0 ? Number(form.order) : leadership.length + 1,
    };

    try {
      if (editingId) {
        await leadershipService.update(editingId, payload);
        if (setLeadership) {
          setLeadership((prev) =>
            prev.map((l) => (l.id === editingId ? { ...l, ...payload } : l))
          );
        }
        showToast('Leadership profile updated!');
      } else {
        const id = await leadershipService.create(payload);
        if (setLeadership) {
          setLeadership((prev) => [...prev, { id, ...payload }]);
        }
        showToast('Leadership profile & photo published!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save leadership profile:', err);
      showToast('Could not save leadership profile to Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'Delete Leadership Profile',
      message: 'Are you sure you want to delete this leadership profile and photo?',
      actionLabel: 'Yes, Delete Profile',
      onConfirm: async () => {
        try {
          await leadershipService.delete(id);
          if (setLeadership) setLeadership((prev) => prev.filter((l) => l.id !== id));
          if (editingId === id) resetForm();
          showToast('Leadership profile deleted.');
        } catch (err) {
          console.error('Failed to delete leadership profile:', err);
          showToast('Could not delete leadership profile from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Remove All Leadership Profiles',
      message: 'Are you sure you want to delete ALL Leadership profiles?',
      actionLabel: 'Yes, Clear All Leadership Profiles',
      onConfirm: async () => {
        try {
          await leadershipService.clearAll();
          if (setLeadership) setLeadership([]);
          resetForm();
          showToast('All leadership profiles cleared.');
        } catch (err) {
          console.error('Error clearing leadership docs:', err);
          showToast('Failed to clear leadership profiles.', 'error');
        }
      },
    });
  };

  const sortedLeaders = [...leadership].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
            <UserPlus className="w-4 h-4" />
            <span>{editingId ? 'Edit Leadership Profile' : 'Add Leadership Profile'}</span>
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
            placeholder="Leader Full Name (e.g. Sr. Beatrice Mwangi)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              required
              placeholder="Role (e.g. Principal)"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="col-span-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="number"
              min={1}
              title="Display Order"
              placeholder="Order"
              value={form.order}
              onChange={(e) => setForm({ ...form, order: parseInt(e.target.value, 10) || 1 })}
              className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <input
            type="text"
            placeholder="Academic Title / Qualifications"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Profile Photo Upload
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
              placeholder="OR Photo URL"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />

            {form.imageUrl && (
              <div className="mt-2 h-24 w-24 rounded-xl overflow-hidden border border-emerald-500/50 relative">
                <img
                  loading="lazy"
                  src={form.imageUrl}
                  alt="Leader preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                  className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/80 text-red-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <input
            type="text"
            placeholder="Leadership Quote"
            value={form.quote}
            onChange={(e) => setForm({ ...form, quote: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <textarea
            rows={3}
            placeholder="Biography / Summary"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none resize-none"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center space-x-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingId ? 'Update Leadership Profile' : 'Publish Leadership Profile'}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[540px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            Leadership Profiles ({sortedLeaders.length})
          </h4>
          {sortedLeaders.length > 0 && (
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

        {sortedLeaders.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            No leadership profiles added yet.
          </div>
        ) : (
          sortedLeaders.map((leader) => (
            <div
              key={leader.id}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 flex items-center space-x-4"
            >
              <img
                loading="lazy"
                src={leader.imageUrl}
                alt={leader.name}
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-800"
              />
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    {leader.role}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                    #{leader.order || 1}
                  </span>
                </div>
                <h5 className="text-xs font-bold truncate text-slate-900 dark:text-white">
                  {leader.name}
                </h5>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {leader.title || leader.bio}
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(leader)}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                  title="Edit Profile"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(leader.id)}
                  className="p-2 rounded-xl bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                  title="Delete Profile"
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
