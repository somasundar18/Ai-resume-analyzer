import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FolderGit2,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import ScoreBar from '../components/jd/ScoreBar.jsx';
import { apiFetch } from '../lib/api.js';

export default function JdMatchPage() {
  const location = useLocation();
  const [analysis, setAnalysis] = useState(location.state?.analysis || null);
  const [resumeChanged, setResumeChanged] = useState(false);
  const [staleAnalysis, setStaleAnalysis] = useState(null);
  const [recalculating, setRecalculating] = useState(false);
  const [loading, setLoading] = useState(!location.state?.analysis);
  const [error, setError] = useState('');
  const [retryingSuggestions, setRetryingSuggestions] = useState(false);
  const [retryError, setRetryError] = useState('');

  const handleRecalculate = async () => {
    if (!staleAnalysis?.id) return;
    setError('');
    setRecalculating(true);
    try {
      const res = await apiFetch(`/api/jobs/jd/${staleAnalysis.id}/recalculate`, {
        method: 'POST',
      });
      setAnalysis(res.analysis);
      setResumeChanged(false);
      setStaleAnalysis(null);
    } catch (err) {
      setError(err.message || 'Failed to recalculate JD match.');
    } finally {
      setRecalculating(false);
    }
  };

  const handleRetrySuggestions = async () => {
    if (!analysis?.id) return;
    setRetryError('');
    setRetryingSuggestions(true);
    try {
      const res = await apiFetch(`/api/jobs/jd/${analysis.id}/retry-suggestions`, {
        method: 'POST',
      });
      setAnalysis(res.analysis);
    } catch (err) {
      setRetryError(err.message || 'Could not load suggestions. Please try again.');
    } finally {
      setRetryingSuggestions(false);
    }
  };

  useEffect(() => {
    if (location.state?.analysis) return;
    let active = true;
    apiFetch('/api/jobs/jd/latest')
      .then((res) => {
        if (active) {
          setAnalysis(res.analysis || null);
          setResumeChanged(Boolean(res.resumeChanged));
          setStaleAnalysis(res.staleAnalysis || null);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load latest JD analysis.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [location.state]);

  return (
    <AppLayout
      title="JD Match Analysis"
      subtitle="Weighted deterministic match breakdown, resume score, skill gaps, and AI coaching"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading JD match analysis...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && !analysis && resumeChanged && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">Your resume changed</h2>
          <p className="mt-1 text-sm text-slate-600">
            Your previous JD match for{' '}
            <span className="font-semibold">{staleAnalysis?.customTitle}</span> was calculated on an
            older resume (saved in history). Recalculate against your current active resume to view
            updated results.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              disabled={recalculating}
              onClick={handleRecalculate}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {recalculating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {recalculating ? 'Recalculating...' : 'Recalculate'}
            </button>
            <Link
              to="/candidate/jd/select"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Select Another JD
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && !analysis && !resumeChanged && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Target className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">No JD analysis yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Select a predefined job, paste a JD, or upload a JD to compute your match breakdown.
          </p>
          <Link
            to="/candidate/jd/select"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Sparkles className="h-4 w-4" />
            Select a JD
          </Link>
        </div>
      )}

      {!loading && !error && analysis && (
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                    Selected JD Match
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">{analysis.customTitle}</h2>
                </div>
                <div className="rounded-xl bg-brand-50 px-4 py-2 text-right">
                  <div className="text-2xl font-extrabold text-brand-700">
                    {analysis.finalMatchPercent}%
                  </div>
                  <div className="text-[11px] font-medium text-brand-600">Final Match</div>
                </div>
              </div>
              {analysis.aiExplanation && (
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  {analysis.aiExplanation}
                </p>
              )}
              <div className="mt-4">
                <Link
                  to="/candidate/jd/select"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Compare against another JD &rarr;
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Resume Score
                </span>
                <span className="text-xl font-bold text-slate-900">
                  {analysis.resumeScore?.total ?? '--'} / 100
                </span>
              </div>
              {analysis.resumeScore?.breakdown && (
                <div className="mt-4 space-y-3">
                  <ScoreBar
                    label="Skills"
                    score={analysis.resumeScore.breakdown.skills?.score ?? 0}
                    max={30}
                  />
                  <ScoreBar
                    label="Projects"
                    score={analysis.resumeScore.breakdown.projects?.score ?? 0}
                    max={25}
                  />
                  <ScoreBar
                    label="Experience / Internships"
                    score={analysis.resumeScore.breakdown.experience?.score ?? 0}
                    max={20}
                  />
                  <ScoreBar
                    label="Education"
                    score={analysis.resumeScore.breakdown.education?.score ?? 0}
                    max={15}
                  />
                  <ScoreBar
                    label="Certs & Achievements"
                    score={analysis.resumeScore.breakdown.certificationsAndAchievements?.score ?? 0}
                    max={10}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">JD Match % Breakdown</h3>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {(analysis.breakdown || []).map((item) => (
                <ScoreBar
                  key={item.key}
                  label={item.label}
                  score={item.score}
                  inactive={!item.active}
                  subtitle={
                    item.active && item.effectiveWeightPercent
                      ? `(weight: ${item.effectiveWeightPercent}%)`
                      : `(base: ${item.baseWeightPercent}%)`
                  }
                />
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Matched Skills ({analysis.matchingSkills?.length || 0})
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {analysis.matchingSkills?.length ? (
                  analysis.matchingSkills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <p className="text-xs italic text-slate-400">No direct skill matches found.</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
                <XCircle className="h-4 w-4" />
                Missing Skills ({analysis.missingSkills?.length || 0})
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {analysis.missingSkills?.length ? (
                  analysis.missingSkills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <p className="text-xs italic text-slate-400">No missing required skills.</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-700">
                <AlertTriangle className="h-4 w-4" />
                Keyword Gaps ({analysis.keywordGaps?.length || 0})
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {analysis.keywordGaps?.length ? (
                  analysis.keywordGaps.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <p className="text-xs italic text-slate-400">No major keyword gaps detected.</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FolderGit2 className="h-4 w-4 text-brand-600" />
                Relevant Projects
              </div>
              <div className="mt-3 space-y-3">
                {analysis.relevantProjects?.length ? (
                  analysis.relevantProjects.map((p, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-50 p-3">
                      <div className="text-sm font-semibold text-slate-900">{p.title}</div>
                      {p.description && (
                        <p className="mt-1 text-xs text-slate-600">{p.description}</p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs italic text-slate-400">
                    No projects directly matched this JD&apos;s keywords.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Briefcase className="h-4 w-4 text-brand-600" />
                Relevant Experience &amp; Internships
              </div>
              <div className="mt-3 space-y-3">
                {analysis.relevantExperience?.length ? (
                  analysis.relevantExperience.map((e, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-50 p-3">
                      <div className="text-sm font-semibold text-slate-900">
                        {e.role || 'Role'} {e.company ? `at ${e.company}` : ''}
                      </div>
                      {e.description && (
                        <p className="mt-1 text-xs text-slate-600">{e.description}</p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs italic text-slate-400">
                    No experience entries directly matched this JD&apos;s keywords.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Lightbulb className="h-4 w-4 text-brand-600" />
                Improvement Suggestions
              </div>
              {!analysis.suggestionsAvailable && (
                <button
                  type="button"
                  disabled={retryingSuggestions}
                  onClick={handleRetrySuggestions}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  {retryingSuggestions ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Retry Suggestions
                </button>
              )}
            </div>

            {retryError && (
              <p className="mt-2 text-xs text-red-600">{retryError}</p>
            )}

            {analysis.suggestionsAvailable && analysis.improvements?.length > 0 ? (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
                {analysis.improvements.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm italic text-slate-500">
                Suggestions unavailable. Your calculated match scores above are saved—click Retry
                Suggestions to fetch AI coaching.
              </p>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
