import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Lightbulb,
  Mic,
  TrendingDown,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

export default function InterviewFeedbackPage() {
  const [data, setData] = useState({ attempts: [], selected: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFeedback = async (sessionId = null) => {
    setLoading(true);
    setError('');
    try {
      const url = sessionId
        ? `/api/interview/feedback?sessionId=${sessionId}`
        : '/api/interview/feedback';
      const res = await apiFetch(url);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load interview feedback.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  const selected = data.selected;

  return (
    <AppLayout
      title="Interview Feedback"
      subtitle="Readiness score, module breakdown, strengths, weaknesses, and coaching for completed attempts"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading interview feedback...
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && !selected && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Mic className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            No completed interviews yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Complete all 5 modules in an interview attempt to unlock your readiness score and
            detailed feedback. (Abandoned attempts are excluded.)
          </p>
          <Link
            to="/candidate/interview"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Go to Interview
          </Link>
        </div>
      )}

      {!loading && !error && selected && (
        <div className="space-y-6">
          {data.attempts.length > 1 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
              <label className="text-xs font-semibold text-slate-700">
                Completed Attempt:
              </label>
              <select
                value={selected.id}
                onChange={(e) => loadFeedback(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
              >
                {data.attempts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.targetRole} — {a.readinessScore}% (
                    {new Date(a.completedAt || a.startedAt).toLocaleDateString()})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                  {selected.targetRole}
                </span>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Overall Interview Readiness
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Completed {selected.completedAt ? new Date(selected.completedAt).toLocaleString() : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5">
                <Award className="h-5 w-5 text-brand-600" />
                <div>
                  <div className="text-2xl font-extrabold text-brand-700">
                    {selected.readinessScore ?? '--'}%
                  </div>
                  <div className="text-[11px] font-medium text-brand-600">Readiness Score</div>
                </div>
              </div>
            </div>

            {selected.overallFeedback && (
              <p className="mt-4 text-sm leading-relaxed text-slate-700">
                {selected.overallFeedback}
              </p>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(selected.moduleScores || []).map((ms) => (
                <div
                  key={ms.module}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="text-xs font-bold text-slate-700">{ms.module}</div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900">{ms.score}%</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Strengths
              </div>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                {selected.strengths?.length ? (
                  selected.strengths.map((s, idx) => <li key={idx}>{s}</li>)
                ) : (
                  <li className="italic text-slate-400">No strengths recorded.</li>
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-700">
                <TrendingDown className="h-4 w-4" />
                Weaknesses
              </div>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                {selected.weaknesses?.length ? (
                  selected.weaknesses.map((w, idx) => <li key={idx}>{w}</li>)
                ) : (
                  <li className="italic text-slate-400">No weaknesses recorded.</li>
                )}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Lightbulb className="h-4 w-4 text-brand-600" />
              Next-Step Suggestions
            </div>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
              {selected.suggestions?.length ? (
                selected.suggestions.map((tip, idx) => <li key={idx}>{tip}</li>)
              ) : (
                <li className="italic text-slate-400">Great performance across all modules.</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
