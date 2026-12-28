import React, { useState } from 'react';
import { JobPosting } from '../../types';
import { jobsService } from '../../services/firebaseService';
import { EMPLOYMENT_TYPES } from '../../utils/validation';
import { ConfirmFn, ToastFn } from './shared';
import { Plus, Trash2, Edit, Loader2 } from 'lucide-react';

interface JobsTabProps {
  jobs: JobPosting[];
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  setJobs?: React.Dispatch<React.SetStateAction<JobPosting[]>>;
  onRefreshData: (force?: boolean) => void;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

const EMPTY_JOB = {
  title: '',
  department: '',
  employmentType: 'Full-time' as JobPosting['employmentType'],
  deadline: '',
  description: '',
  requirementsStr: '',
};

export const JobsTab: React.FC<JobsTabProps> = ({
  jobs,
  totalCount,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  setJobs,
  onRefreshData,
  showToast,
  confirmAction,
}) => {
  const [form, setForm] = useState(EMPTY_JOB);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setForm(EMPTY_JOB);
    setEditingId(null);
  };

  const handleEdit = (job: JobPosting) => {
    setEditingId(job.id);
    setForm({
      title: job.title || '',
      department: job.department || '',
      employmentType: job.employmentType || 'Full-time',
      deadline: job.deadline || '',
      description: job.description || '',
      requirementsStr: (job.requirements || []).join('\n'),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const requirements = form.requirementsStr
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);

    const payload = {
      title: form.title.trim(),
      department: form.department.trim(),
      employmentType: form.employmentType,
      deadline: form.deadline.trim(),
      description: form.description.trim(),
      requirements,
    };

    try {
      if (editingId) {
        await jobsService.update(editingId, payload);
        if (setJobs) {
          setJobs((prev) => prev.map((j) => (j.id === editingId ? { ...j, ...payload } : j)));
        }
        showToast('Job vacancy updated!');
      } else {
        const id = await jobsService.create(payload);
        if (setJobs) {
          setJobs((prev) => [{ id, ...payload }, ...prev]);
        }
        onRefreshData(true);
        showToast('Job vacancy published!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save job posting:', err);
      showToast('Could not save job vacancy to Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    confirmAction({
      title: 'Remove Job Opportunity',
      message: 'Are you sure you want to delete this job vacancy posting?',
      actionLabel: 'Yes, Remove Job',
      onConfirm: async () => {
        try {
          await jobsService.delete(id);
          if (setJobs) setJobs((prev) => prev.filter((j) => j.id !== id));
          if (editingId === id) resetForm();
          onRefreshData(true);
          showToast('Job vacancy removed.');
        } catch (err) {
          console.error('Failed to delete job:', err);
          showToast('Could not delete job vacancy from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Remove All Job Vacancies',
      message: 'Are you sure you want to delete ALL job postings?',
      actionLabel: 'Yes, Clear All Job Postings',
      onConfirm: async () => {
        try {
          await jobsService.clearAll();
          if (setJobs) setJobs([]);
          resetForm();
          onRefreshData(true);
          showToast('All job postings cleared.');
        } catch (err) {
          console.error('Error clearing job docs:', err);
          showToast('Failed to clear job postings.', 'error');
        }
      },
    });
  };

  const displayTotal = typeof totalCount === 'number' ? totalCount : jobs.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Edit Job Vacancy' : 'Post Job Vacancy'}</span>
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
            placeholder="Job Title (e.g. Physics Teacher)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <input
            type="text"
            required
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={form.employmentType}
              onChange={(e) =>
                setForm({
                  ...form,
                  employmentType: e.target.value as JobPosting['employmentType'],
                })
              }
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            >
              {EMPLOYMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Deadline (e.g. June 30, 2027)"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <textarea
            rows={3}
            required
            placeholder="Job Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none resize-none"
          />

          <textarea
            rows={3}
            placeholder="Key Requirements (one per line)"
            value={form.requirementsStr}
            onChange={(e) => setForm({ ...form, requirementsStr: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none resize-none"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center space-x-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingId ? 'Update Vacancy' : 'Publish Job Vacancy'}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[540px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            Open Vacancies (Showing {jobs.length} of {displayTotal})
          </h4>
          {jobs.length > 0 && (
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

        {jobs.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            No open vacancies posted yet.
          </div>
        ) : (
          jobs.map((job) => (
            <div
              key={job.id}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                    {job.department}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                    {job.employmentType}
                  </span>
                </div>
                <div className="flex items-center space-x-1.5">
                  {job.deadline && (
                    <span className="text-[11px] text-red-600 dark:text-red-400 font-bold mr-1">
                      Deadline: {job.deadline}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleEdit(job)}
                    className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                    title="Edit Vacancy"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(job.id)}
                    className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                    title="Delete Vacancy"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <h5 className="text-sm font-bold text-slate-900 dark:text-white">{job.title}</h5>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {job.description}
              </p>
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
              <span>{loadingMore ? 'Loading more...' : 'Load More Vacancies'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
