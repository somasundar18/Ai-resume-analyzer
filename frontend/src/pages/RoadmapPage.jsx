import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Map as MapIcon,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

export default function RoadmapPage() {
  const [roadmap, setRoadmap] = useState(null);
  const [resumeChanged, setResumeChanged] = useState(false);
  const [targetRole, setTargetRole] = useState('Full Stack Software Engineer');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/roadmap');
      setRoadmap(res.roadmap || null);
      setResumeChanged(Boolean(res.resumeChanged));
      if (res.roadmap?.targetRole) {
        setTargetRole(res.roadmap.targetRole);
      } else if (res.staleTargetRole) {
        setTargetRole(res.staleTargetRole);
      }
    } catch (err) {
      setError(err.message || 'Failed to load roadmap.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap]);

  const handleGenerate = async () => {
    if (!targetRole.trim()) return;
    setError('');
    setGenerating(true);
    try {
      const res = await apiFetch('/api/roadmap/generate', {
        method: 'POST',
        body: JSON.stringify({ targetRole: targetRole.trim() }),
      });
      setRoadmap(res.roadmap);
      setResumeChanged(false);
    } catch (err) {
      setError(err.message || 'Failed to generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <AppLayout
      title="Preparation Roadmap"
      subtitle="Prioritized, phased plan tailored to your target role, active resume, JD gaps, and interview weaknesses"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading preparation roadmap...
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

      {!loading && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-[240px] flex-1">
                <label className="block text-xs font-medium text-slate-700">Target Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={generating || !targetRole.trim()}
                onClick={handleGenerate}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {generating
                  ? 'Generating Roadmap...'
                  : roadmap
                  ? 'Regenerate Roadmap'
                  : 'Generate Roadmap'}
              </button>
            </div>
          </div>

          {resumeChanged && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">Your resume changed</h2>
              <p className="mt-1 text-xs text-slate-600">
                Your previous roadmap was generated for an older resume. Click &ldquo;Regenerate
                Roadmap&rdquo; to update phases for your active resume.
              </p>
            </div>
          )}

          {!resumeChanged && !roadmap && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <MapIcon className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">No roadmap yet</h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your target role above and click &ldquo;Generate Roadmap&rdquo;.
              </p>
            </div>
          )}

          {!resumeChanged && roadmap && (
            <div className="space-y-4">
              {roadmap.summary && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-relaxed text-slate-700">
                  {roadmap.summary}
                </div>
              )}

              {(roadmap.phases || []).map((phase, idx) => (
                <article
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                        {phase.duration}
                      </span>
                      <h3 className="mt-0.5 text-lg font-bold text-slate-900">{phase.phase}</h3>
                    </div>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-semibold capitalize ${
                        phase.priority === 'high'
                          ? 'bg-red-50 text-red-700'
                          : phase.priority === 'medium'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {phase.priority} priority
                    </span>
                  </div>

                  {phase.focusAreas?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {phase.focusAreas.map((area) => (
                        <span
                          key={area}
                          className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  )}

                  {phase.tasks?.length > 0 && (
                    <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                      {phase.tasks.map((task, i) => (
                        <li key={i}>{task}</li>
                      ))}
                    </ul>
                  )}

                  {phase.milestone && (
                    <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Milestone: {phase.milestone}</span>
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
