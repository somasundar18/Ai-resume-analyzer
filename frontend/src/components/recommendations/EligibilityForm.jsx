import { useState } from 'react';
import { Save } from 'lucide-react';

export default function EligibilityForm({ initialValues = {}, missingFields = [], onSubmit, saving }) {
  const [form, setForm] = useState({
    dob: initialValues.dob || '',
    degreeCompleted: initialValues.degreeCompleted || 'completed',
    scoreMode: initialValues.cgpa !== undefined && !initialValues.percentage ? 'cgpa' : 'percentage',
    percentage: initialValues.percentage ?? '',
    cgpa: initialValues.cgpa ?? '',
    branch: initialValues.branch || '',
    graduationYear: initialValues.graduationYear ?? '',
    experienceYears: initialValues.experienceYears ?? 0,
  });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        dob: form.dob,
        degreeCompleted: form.degreeCompleted,
        branch: form.branch.trim(),
        graduationYear: Number(form.graduationYear),
        experienceYears: Number(form.experienceYears),
      };
      if (form.scoreMode === 'cgpa') {
        payload.cgpa = Number(form.cgpa);
      } else {
        payload.percentage = Number(form.percentage);
      }
      await onSubmit(payload);
    } catch (err) {
      setError(err.message || 'Failed to save eligibility details.');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-base font-semibold text-slate-900">
        Government Job Eligibility Details
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        Provide these details so the eligibility engine can verify age, degree, marks, branch, and
        experience rules.
        {missingFields.length > 0 && ` Missing: ${missingFields.join(', ')}.`}
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700">Date of Birth</label>
          <input
            type="date"
            required
            value={form.dob}
            onChange={(e) => setForm({ ...form, dob: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Degree Status</label>
          <select
            value={form.degreeCompleted}
            onChange={(e) => setForm({ ...form, degreeCompleted: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="completed">Completed</option>
            <option value="pursuing">Still Pursuing</option>
            <option value="not_completed">Not Completed</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Score Format</label>
          <select
            value={form.scoreMode}
            onChange={(e) => setForm({ ...form, scoreMode: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="cgpa">CGPA (out of 10)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            {form.scoreMode === 'cgpa' ? 'CGPA (0 - 10)' : 'Percentage (0 - 100)'}
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            max={form.scoreMode === 'cgpa' ? 10 : 100}
            required
            value={form.scoreMode === 'cgpa' ? form.cgpa : form.percentage}
            onChange={(e) =>
              setForm({
                ...form,
                [form.scoreMode === 'cgpa' ? 'cgpa' : 'percentage']: e.target.value,
              })
            }
            placeholder={form.scoreMode === 'cgpa' ? '8.5' : '78.5'}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Branch / Stream (e.g. CSE, IT, ECE)
          </label>
          <input
            type="text"
            required
            value={form.branch}
            onChange={(e) => setForm({ ...form, branch: e.target.value })}
            placeholder="CSE"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Graduation Year</label>
          <input
            type="number"
            min="1980"
            max="2035"
            required
            value={form.graduationYear}
            onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
            placeholder="2025"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700">
            Work Experience (Years)
          </label>
          <input
            type="number"
            step="0.5"
            min="0"
            max="50"
            required
            value={form.experienceYears}
            onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving & Evaluating...' : 'Save & Check Eligibility'}
        </button>
      </div>
    </form>
  );
}
