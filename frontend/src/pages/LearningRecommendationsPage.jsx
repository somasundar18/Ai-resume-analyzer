import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  GraduationCap,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

export default function LearningRecommendationsPage() {
  const [recommendations, setRecommendations] = useState([]);
  const [resumeChanged, setResumeChanged] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/roadmap/learning');
      setRecommendations(res.recommendations || []);
      setResumeChanged(Boolean(res.resumeChanged));
    } catch (err) {
      setError(err.message || 'Failed to load learning recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleGenerate = async () => {
    setError('');
    setGenerating(true);
    try {
      const res = await apiFetch('/api/roadmap/learning/generate', { method: 'POST' });
      setRecommendations(res.recommendations || []);
      setResumeChanged(false);
    } catch (err) {
      setError(err.message || 'Failed to generate learning recommendations.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AppLayout
      title="Learning Recommendations"
      subtitle="Personalized study topics and practice tasks from your active resume, JD gaps, and interview weaknesses"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading learning recommendations...
        </div>
      )}

      {!loading && error && (
        <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {!loading && resumeChanged && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">Your resume changed</h2>
          <p className="mt-1 text-xs text-slate-600">
            Previous learning recommendations were generated for an older resume. Regenerate them
            against your current active resume.
          </p>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {generating ? 'Regenerating...' : 'Regenerate Recommendations'}
          </button>
        </div>
      )}

      {!loading && !resumeChanged && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
            <div className="text-xs text-slate-600">
              Recommendations are tailored to your active resume, JD/job gaps, and completed
              interview weaknesses.
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {generating
                ? 'Generating...'
                : recommendations.length > 0
                ? 'Regenerate'
                : 'Generate Recommendations'}
            </button>
          </div>

          {recommendations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <GraduationCap className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                No learning recommendations generated yet
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Click &ldquo;Generate Recommendations&rdquo; above to build your personalized study
                list.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {recommendations.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                        {rec.category}
                      </span>
                      <h3 className="mt-1 text-base font-bold text-slate-900">{rec.title}</h3>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        rec.priority === 'high'
                          ? 'bg-red-50 text-red-700'
                          : rec.priority === 'medium'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {rec.priority}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{rec.description}</p>

                  {rec.skills?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {rec.skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  {rec.resources?.length > 0 && (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <div className="text-[11px] font-semibold text-slate-700">Practice Tasks:</div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                        {rec.resources.map((task, idx) => (
                          <li key={idx}>{task}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}
