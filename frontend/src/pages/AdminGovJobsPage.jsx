import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

const EMPTY_GOV = {
  organization: '',
  title: '',
  qualification: '',
  requiredSkills: '',
  recruitmentProcess: '',
  officialNotificationUrl: '',
  closingDate: '',
  lastVerified: '',
  minAge: 18,
  maxAge: 30,
  minPercentage: 60,
  degreeRequired: true,
  allowedBranches: 'CSE, CS, IT',
  minExperienceYears: 0,
};

function toDateInput(val) {
  return val ? String(val).slice(0, 10) : '';
}

export default function AdminGovJobsPage() {
  const [govJobs, setGovJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_GOV);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadGovJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/jobs/admin/government-jobs');
      setGovJobs(res.govJobs || []);
    } catch (err) {
      setError(err.message || 'Failed to load government jobs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGovJobs();
  }, [loadGovJobs]);

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_GOV);
    setShowForm(true);
  };

  const startEdit = (job) => {
    const r = job.eligibilityRule || {};
    setEditingId(job.id);
    setForm({
      organization: job.organization,
      title: job.title,
      qualification: job.qualification,
      requiredSkills: (job.requiredSkills || []).join(', '),
      recruitmentProcess: job.recruitmentProcess,
      officialNotificationUrl: job.officialNotificationUrl,
      closingDate: toDateInput(job.closingDate),
      lastVerified: toDateInput(job.lastVerified),
      minAge: r.minAge ?? '',
      maxAge: r.maxAge ?? '',
      minPercentage: r.minPercentage ?? '',
      degreeRequired: r.degreeRequired ?? true,
      allowedBranches: (r.allowedBranches || []).join(', '),
      minExperienceYears: r.minExperienceYears ?? 0,
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        organization: form.organization,
        title: form.title,
        qualification: form.qualification,
        requiredSkills: form.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        recruitmentProcess: form.recruitmentProcess,
        officialNotificationUrl: form.officialNotificationUrl,
        closingDate: form.closingDate || null,
        lastVerified: form.lastVerified || null,
        eligibilityRules: {
          minAge: form.minAge !== '' ? Number(form.minAge) : null,
          maxAge: form.maxAge !== '' ? Number(form.maxAge) : null,
          minPercentage: form.minPercentage !== '' ? Number(form.minPercentage) : null,
          degreeRequired: Boolean(form.degreeRequired),
          allowedBranches: form.allowedBranches.split(',').map((s) => s.trim()).filter(Boolean),
          minExperienceYears: form.minExperienceYears !== '' ? Number(form.minExperienceYears) : 0,
        },
      };

      if (editingId) {
        await apiFetch(`/api/jobs/admin/government-jobs/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/jobs/admin/government-jobs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowForm(false);
      await loadGovJobs();
    } catch (err) {
      setError(err.message || 'Failed to save government job.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await apiFetch(`/api/jobs/admin/government-jobs/${id}`, { method: 'DELETE' });
      await loadGovJobs();
    } catch (err) {
      setError(err.message || 'Failed to delete government job.');
    }
  };

  return (
    <AppLayout
      title="Government Jobs & Rules"
      subtitle="Manage government dataset entries, eligibility rules, and closing/verification dates"
    >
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
          Add Government Job
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Government Job' : 'Create Government Job'}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Organization</label>
              <input
                required
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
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
              <label className="block text-xs font-medium text-slate-700">
                Official Notification URL
              </label>
              <input
                type="url"
                required
                value={form.officialNotificationUrl}
                onChange={(e) => setForm({ ...form, officialNotificationUrl: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Qualification</label>
              <input
                required
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Recruitment Process</label>
              <input
                required
                value={form.recruitmentProcess}
                onChange={(e) => setForm({ ...form, recruitmentProcess: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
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
                Allowed Branches (comma-separated)
              </label>
              <input
                value={form.allowedBranches}
                onChange={(e) => setForm({ ...form, allowedBranches: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Min Age</label>
              <input
                type="number"
                value={form.minAge}
                onChange={(e) => setForm({ ...form, minAge: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Max Age</label>
              <input
                type="number"
                value={form.maxAge}
                onChange={(e) => setForm({ ...form, maxAge: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Min Percentage (%)</label>
              <input
                type="number"
                step="0.1"
                value={form.minPercentage}
                onChange={(e) => setForm({ ...form, minPercentage: e.target.value })}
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
            <div className="flex items-center gap-2 pt-5">
              <input
                id="degReq"
                type="checkbox"
                checked={form.degreeRequired}
                onChange={(e) => setForm({ ...form, degreeRequired: e.target.checked })}
              />
              <label htmlFor="degReq" className="text-xs font-medium text-slate-700">
                Completed Degree Required
              </label>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Government Job'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading government jobs...
        </div>
      ) : (
        <div className="space-y-3">
          {govJobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                <p className="text-xs font-medium text-slate-600">{job.organization}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Age {job.eligibilityRule?.minAge ?? '--'}–{job.eligibilityRule?.maxAge ?? '--'} •
                  Min {job.eligibilityRule?.minPercentage ?? '--'}% • Closing:{' '}
                  {toDateInput(job.closingDate) || 'Not specified'} • Verified:{' '}
                  {toDateInput(job.lastVerified) || 'Not specified'}
                </p>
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
