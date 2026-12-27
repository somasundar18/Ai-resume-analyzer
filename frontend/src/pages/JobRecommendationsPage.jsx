import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  MapPin,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

function formatDateLabel(val) {
  if (!val) return 'Not specified';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? 'Not specified' : d.toLocaleDateString();
}

export default function JobRecommendationsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/jobs/recommendations/jobs');
      setJobs(res.jobs || []);
    } catch (err) {
      setError(err.message || 'Failed to load job recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  return (
    <AppLayout
      title="Recommended Jobs"
      subtitle="Dataset-wide private tech jobs ranked deterministically against your latest resume"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Ranking dataset jobs and generating AI explanations...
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
            onClick={loadRecommendations}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">No dataset jobs available</h2>
          <p className="mt-1 text-sm text-slate-500">
            There are currently no active job listings in the dataset.
          </p>
        </div>
      )}

      {!loading && !error && jobs.length > 0 && (
        <div className="space-y-4">
          {jobs.map((job, idx) => (
            <article
              key={job.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      #{idx + 1}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900">{job.title}</h2>
                    {job.isClosed && (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        Closed
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{job.company}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location}
                    </span>
                    <span>Closing: {formatDateLabel(job.closingDate)}</span>
                    <span>Last Verified: {formatDateLabel(job.lastVerified)}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-brand-50 px-4 py-2 text-right">
                  <div className="text-xl font-extrabold text-brand-700">{job.matchPercent}%</div>
                  <div className="text-[11px] font-medium text-brand-600">Match</div>
                </div>
              </div>

              {job.aiExplanation && (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <span>{job.aiExplanation}</span>
                </div>
              )}

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Matching Skills ({job.matchingSkills?.length || 0})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {job.matchingSkills?.length ? (
                      job.matchingSkills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                        >
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs italic text-slate-400">None</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
                    <XCircle className="h-3.5 w-3.5" />
                    Missing Skills ({job.missingSkills?.length || 0})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {job.missingSkills?.length ? (
                      job.missingSkills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-800"
                        >
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs italic text-slate-400">None</span>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
