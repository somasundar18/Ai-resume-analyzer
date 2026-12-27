import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Check,
  FileText,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

export default function JdSelectPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('predefined');
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [customTitle, setCustomTitle] = useState('');
  const [jdText, setJdText] = useState('');
  const [jdFile, setJdFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/jobs/predefined')
      .then((res) => {
        if (active) {
          setJobs(res.jobs || []);
          if (res.jobs?.length) setSelectedJobId(res.jobs[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load predefined jobs.');
      })
      .finally(() => {
        if (active) setLoadingJobs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAnalyze = async () => {
    setError('');
    setAnalyzing(true);

    try {
      let res;
      if (mode === 'upload') {
        if (!jdFile) {
          throw new Error('Please choose a PDF or DOCX job description file.');
        }
        const formData = new FormData();
        formData.append('jdFile', jdFile);
        if (customTitle.trim()) formData.append('customTitle', customTitle.trim());
        res = await apiFetch('/api/jobs/jd/analyze', {
          method: 'POST',
          body: formData,
        });
      } else if (mode === 'paste') {
        if (jdText.trim().length < 20) {
          throw new Error('Please paste a job description (at least 20 characters).');
        }
        res = await apiFetch('/api/jobs/jd/analyze', {
          method: 'POST',
          body: JSON.stringify({
            customTitle: customTitle.trim() || undefined,
            jdText: jdText.trim(),
          }),
        });
      } else {
        if (!selectedJobId) {
          throw new Error('Please select one of the predefined jobs.');
        }
        res = await apiFetch('/api/jobs/jd/analyze', {
          method: 'POST',
          body: JSON.stringify({ jobListingId: selectedJobId }),
        });
      }

      navigate('/candidate/jd/match', { state: { analysis: res.analysis } });
    } catch (err) {
      setError(err.message || 'JD analysis failed. Please retry.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <AppLayout
      title="Select Job Description"
      subtitle="Pick one of the 5 curated jobs, paste a JD, or upload a PDF/DOCX JD"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">
          {[
            { id: 'predefined', label: 'Predefined Jobs (5)', icon: Briefcase },
            { id: 'paste', label: 'Paste JD', icon: FileText },
            { id: 'upload', label: 'Upload JD (PDF/DOCX)', icon: Upload },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError('');
                }}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {mode === 'predefined' && (
          <div className="space-y-3">
            {loadingJobs ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                Loading predefined jobs...
              </div>
            ) : jobs.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No predefined jobs found in dataset.
              </div>
            ) : (
              jobs.map((job) => {
                const selected = selectedJobId === job.id;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedJobId(job.id)}
                    className={`w-full rounded-xl border p-5 text-left transition ${
                      selected
                        ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-base font-semibold text-slate-900">{job.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">{job.company}</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {job.location}
                          </span>
                          <span>
                            Exp: {job.experienceMin}–{job.experienceMax ?? job.experienceMin} yrs
                          </span>
                        </div>
                      </div>
                      {selected && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 text-xs text-slate-600 line-clamp-2">{job.jdText}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(job.requiredSkills || []).map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {mode === 'paste' && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Role / Job Title (optional)
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Full Stack Engineer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Paste Job Description
              </label>
              <textarea
                rows={9}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the full job description including required skills, technologies, experience, and education..."
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {mode === 'upload' && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Role / Job Title (optional)
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Backend Developer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Upload JD File (PDF or DOCX, max 5 MB)
              </label>
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) => setJdFile(e.target.files?.[0] || null)}
                className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing JD Match...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze Match
              </>
            )}
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
