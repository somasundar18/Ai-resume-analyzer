import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  Edit3,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import EligibilityForm from '../components/recommendations/EligibilityForm.jsx';
import { apiFetch } from '../lib/api.js';

function formatDateLabel(val) {
  if (!val) return 'Not specified';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? 'Not specified' : d.toLocaleDateString();
}

function EligibilityBadge({ status }) {
  if (status === 'ELIGIBLE') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
        <ShieldCheck className="h-3.5 w-3.5" />
        Eligible
      </span>
    );
  }
  if (status === 'NOT_ELIGIBLE') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-bold text-red-800">
        <ShieldAlert className="h-3.5 w-3.5" />
        Not Eligible
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
      <ShieldQuestion className="h-3.5 w-3.5" />
      Cannot Determine
    </span>
  );
}

export default function GovJobRecommendationsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingForm, setSavingForm] = useState(false);
  const [editingEligibility, setEditingEligibility] = useState(false);
  const [error, setError] = useState('');

  const loadGovJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/jobs/recommendations/gov-jobs');
      setData(res);
      setEditingEligibility(false);
    } catch (err) {
      setError(err.message || 'Failed to load government job recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGovJobs();
  }, [loadGovJobs]);

  const handleSaveEligibility = async (payload) => {
    setSavingForm(true);
    try {
      await apiFetch('/api/jobs/recommendations/gov-jobs/eligibility', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadGovJobs();
    } finally {
      setSavingForm(false);
    }
  };

  const showForm = data?.needsEligibilityInfo || editingEligibility;

  return (
    <AppLayout
      title="Government Job Recommendations"
      subtitle="Deterministic eligibility verification, skill match %, and official notifications"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Checking eligibility rules and evaluating government roles...
        </div>
      )}

      {!loading && error && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{error}</p>
              {error.toLowerCase().includes('resume') && (
                <Link
                  to="/candidate/resume/upload"
                  className="mt-2 inline-block text-xs font-semibold underline"
                >
                  Upload your resume first &rarr;
                </Link>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={loadGovJobs}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {!loading && !error && showForm && (
        <EligibilityForm
          initialValues={data?.eligibilityInfo}
          missingFields={data?.missingFields || []}
          onSubmit={handleSaveEligibility}
          saving={savingForm}
        />
      )}

      {!loading && !error && !showForm && data && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
            <div className="text-xs text-slate-600">
              Evaluated with: <span className="font-semibold">{data.eligibilityInfo?.branch}</span>{' '}
              • Graduated {data.eligibilityInfo?.graduationYear} •{' '}
              {data.eligibilityInfo?.experienceYears} yrs exp
            </div>
            <button
              type="button"
              onClick={() => setEditingEligibility(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Eligibility Details
            </button>
          </div>

          {data.jobs?.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Building2 className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                No government jobs in dataset
              </h2>
            </div>
          ) : (
            <div className="space-y-4">
              {data.jobs.map((job) => (
                <article
                  key={job.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-bold text-slate-900">{job.title}</h2>
                        <EligibilityBadge status={job.eligibilityStatus} />
                        {job.isClosed && (
                          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            Closed
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-700">{job.organization}</p>
                      <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
                        <span>Closing: {formatDateLabel(job.closingDate)}</span>
                        <span>Last Verified: {formatDateLabel(job.lastVerified)}</span>
                      </div>
                    </div>

                    <div className="w-44">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Skill Match</span>
                        <span>{job.matchPercent}%</span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${job.matchPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-700 md:grid-cols-2">
                    <div>
                      <span className="font-semibold text-slate-900">Qualification: </span>
                      {job.qualification}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">Recruitment Process: </span>
                      {job.recruitmentProcess}
                    </div>
                  </div>

                  {job.eligibilityReasons?.length > 0 && (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600">
                      {job.eligibilityReasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}

                  {job.aiExplanation && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-brand-100 bg-brand-50/40 p-3 text-xs text-slate-700">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <span>{job.aiExplanation}</span>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(job.requiredSkills || []).map((skill) => {
                        const matched = (job.matchingSkills || []).includes(skill);
                        return (
                          <span
                            key={skill}
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                              matched
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {skill}
                          </span>
                        );
                      })}
                    </div>

                    <a
                      href={job.officialNotificationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-slate-50"
                    >
                      Official Notification
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
