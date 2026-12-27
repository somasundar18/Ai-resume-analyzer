import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

const EMPTY_FORM = {
  company: '',
  title: '',
  location: '',
  jdText: '',
  requiredSkills: '',
  preferredTechnologies: '',
  educationReq: '',
  experienceMin: 0,
  experienceMax: '',
  closingDate: '',
  lastVerified: '',
};

function toDateInput(val) {
  if (!val) return '';
  return String(val).slice(0, 10);
}

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/jobs/admin/jobs');
      setJobs(res.jobs || []);
    } catch (err) {
      setError(err.message || 'Failed to load jobs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const startEdit = (job) => {
    setEditingId(job.id);
    setForm({
      company: job.company,
      title: job.title,
      location: job.location,
      jdText: job.jdText,
      requiredSkills: (job.requiredSkills || []).join(', '),
      preferredTechnologies: (job.preferredTechnologies || []).join(', '),
      educationReq: job.educationReq || '',
      experienceMin: job.experienceMin ?? 0,
      experienceMax: job.experienceMax ?? '',
      closingDate: toDateInput(job.closingDate),
      lastVerified: toDateInput(job.lastVerified),
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        company: form.company,
        title: form.title,
        location: form.location,
        jdText: form.jdText,
        requiredSkills: form.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        preferredTechnologies: form.preferredTechnologies.split(',').map((s) => s.trim()).filter(Boolean),
        educationReq: form.educationReq.trim() || null,
        experienceMin: Number(form.experienceMin) || 0,
        experienceMax: form.experienceMax !== '' ? Number(form.experienceMax) : null,
        closingDate: form.closingDate || null,
        lastVerified: form.lastVerified || null,
      };

      if (editingId) {
        await apiFetch(`/api/jobs/admin/jobs/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/jobs/admin/jobs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowForm(false);
      await loadJobs();
    } catch (err) {
      setError(err.message || 'Failed to save job.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await apiFetch(`/api/jobs/admin/jobs/${id}`, { method: 'DELETE' });
      await loadJobs();
    } catch (err) {
      setError(err.message || 'Failed to delete job.');
    }
  };

  return (
    <AppLayout title="Manage Jobs" subtitle="Manage predefined private/tech hub job listings">
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Add Job
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Job Listing' : 'Create Job Listing'}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Company</label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Location</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Required Skills (comma-separated)
              </label>
              <input
                value={form.requiredSkills}
                onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Preferred Technologies (comma-separated)
              </label>
              <input
                value={form.preferredTechnologies}
                onChange={(e) => setForm({ ...form, preferredTechnologies: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Education Req</label>
              <input
                value={form.educationReq}
                onChange={(e) => setForm({ ...form, educationReq: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Min Exp (yrs)</label>
              <input
                type="number"
                min="0"
                value={form.experienceMin}
                onChange={(e) => setForm({ ...form, experienceMin: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Closing Date</label>
              <input
                type="date"
                value={form.closingDate}
                onChange={(e) => setForm({ ...form, closingDate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Last Verified</label>
              <input
                type="date"
                value={form.lastVerified}
                onChange={(e) => setForm({ ...form, lastVerified: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700">Job Description</label>
              <textarea
                required
                rows={4}
                value={form.jdText}
                onChange={(e) => setForm({ ...form, jdText: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Job'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading jobs...
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {job.title} — <span className="font-medium text-slate-600">{job.company}</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {job.location} • Exp {job.experienceMin}–{job.experienceMax ?? job.experienceMin}{' '}
                  yrs
                </p>
                <p className="mt-2 text-xs text-slate-600 line-clamp-2">{job.jdText}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(job)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(job.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
