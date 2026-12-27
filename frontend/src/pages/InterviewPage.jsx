import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  LogOut,
  Mic,
  Play,
  RefreshCw,
  Send,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import CodingEditorPanel from '../components/interview/CodingEditorPanel.jsx';
import CommunicationRecorder from '../components/interview/CommunicationRecorder.jsx';
import ModuleProgressCards from '../components/interview/ModuleProgressCards.jsx';
import { apiFetch } from '../lib/api.js';

const ROLE_PRESETS = [
  'Full Stack Software Engineer',
  'Backend Engineer (Node.js / Java)',
  'Frontend Developer (React)',
  'Python / AI Developer',
];

function formatTimer(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function InterviewPage() {
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState(null);
  const [history, setHistory] = useState([]);
  const [targetRole, setTargetRole] = useState(ROLE_PRESETS[0]);
  const [answerText, setAnswerText] = useState('');
  const [language, setLanguage] = useState('JavaScript');
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [error, setError] = useState('');
  const [completedSummary, setCompletedSummary] = useState(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [activeRes, historyRes] = await Promise.all([
        apiFetch('/api/interview/active'),
        apiFetch('/api/interview/history'),
      ]);
      setState(activeRes.active || null);
      if (activeRes.active) {
        setRemainingSeconds(activeRes.active.moduleConfig.remainingSeconds);
        if (activeRes.active.codingLanguages?.length) {
          setLanguage(activeRes.active.codingLanguages[0]);
        }
      }
      setHistory(historyRes.history || []);
    } catch (err) {
      setError(err.message || 'Failed to load interview state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Countdown timer for active module (pauses during AI evaluation/module transition)
  useEffect(() => {
    if (
      !state ||
      state.session.interviewStatus !== 'IN_PROGRESS' ||
      state.moduleConfig.moduleCompleted ||
      submitting ||
      advancing
    ) {
      return undefined;
    }
    if (remainingSeconds <= 0) return undefined;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [state, remainingSeconds, submitting, advancing]);

  // Handle timer expiry on backend
  useEffect(() => {
    if (
      !state ||
      state.session.interviewStatus !== 'IN_PROGRESS' ||
      state.moduleConfig.moduleCompleted ||
      submitting ||
      advancing ||
      remainingSeconds > 0
    ) {
      return;
    }

    let cancelled = false;
    apiFetch(`/api/interview/${state.session.id}/expire-module`, { method: 'POST' })
      .then((res) => {
        if (cancelled) return;
        if (res.completed) {
          setCompletedSummary(res);
          setState(null);
          loadInitial();
        } else {
          setState(res);
          setRemainingSeconds(res.moduleConfig.remainingSeconds);
          setAnswerText('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Module timer expired.');
      });

    return () => {
      cancelled = true;
    };
  }, [remainingSeconds, state, loadInitial]);

  const handleStart = async () => {
    setError('');
    setCompletedSummary(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/interview/start', {
        method: 'POST',
        body: JSON.stringify({ targetRole }),
      });
      setState(res);
      setRemainingSeconds(res.moduleConfig.remainingSeconds);
      setAnswerText('');
      if (res.codingLanguages?.length) {
        setLanguage(res.codingLanguages[0]);
      }
    } catch (err) {
      setError(err.message || 'Failed to start interview.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answerText.trim()) {
      setError('Please enter or record your answer before submitting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/interview/${state.session.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({
          answerText,
          language: state.session.currentModule === 'CODING' ? language : undefined,
        }),
      });
      if (res.completed) {
        setCompletedSummary(res);
        setState(null);
        await loadInitial();
      } else {
        setState(res);
        setRemainingSeconds(res.moduleConfig.remainingSeconds);
        if (!res.moduleConfig.moduleCompleted) {
          setAnswerText('');
        }
      }
    } catch (err) {
      // Keep answerText intact so candidate can retry!
      setError(err.message || 'Evaluation failed. Your answer was kept—please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextModule = async () => {
    setError('');
    setAdvancing(true);
    try {
      const res = await apiFetch(`/api/interview/${state.session.id}/next-module`, {
        method: 'POST',
      });
      if (res.completed) {
        setCompletedSummary(res);
        setState(null);
        await loadInitial();
      } else {
        setState(res);
        setRemainingSeconds(res.moduleConfig.remainingSeconds);
        setAnswerText('');
        if (res.codingLanguages?.length) {
          setLanguage(res.codingLanguages[0]);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to advance to next module.');
    } finally {
      setAdvancing(false);
    }
  };

  const handleExitInterview = async () => {
    if (!state?.session?.id) return;
    setError('');
    setExiting(true);
    try {
      await apiFetch(`/api/interview/${state.session.id}/exit`, { method: 'POST' });
      setConfirmExit(false);
      setState(null);
      setAnswerText('');
      await loadInitial();
    } catch (err) {
      setError(err.message || 'Failed to exit interview.');
    } finally {
      setExiting(false);
    }
  };

  const mod = state?.session?.currentModule;
  const modCfg = state?.moduleConfig;
  const q = state?.currentQuestion;
  const evalData = state?.lastEvaluation;
  const overallProgress = state
    ? Math.round(
        ((state.session.completedModules?.length || 0) / 5) * 100
      )
    : 0;

  return (
    <AppLayout
      title="5-Module Adaptive Interview"
      subtitle="Sequential HR, Technical, Project, Coding, and Communication rounds"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading interview session...
        </div>
      )}

      {!loading && completedSummary && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                Interview Completed!
              </div>
              <p className="mt-1 text-sm text-emerald-900">
                Readiness Score: <span className="font-bold">{completedSummary.session?.readinessScore}%</span>
              </p>
              {completedSummary.session?.overallFeedback && (
                <p className="mt-2 text-xs text-emerald-800">
                  {completedSummary.session.overallFeedback}
                </p>
              )}
            </div>
            <Link
              to="/candidate/interview/feedback"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              View Full Feedback &rarr;
            </Link>
          </div>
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
            onClick={() => {
              if (state && !modCfg?.moduleCompleted && answerText.trim()) {
                handleSubmitAnswer();
              } else {
                loadInitial();
              }
            }}
            disabled={submitting || loading}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {!loading && !state && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Start New Interview</h2>
            <p className="mt-1 text-xs text-slate-500">
              Choose your target role. Questions are generated from your target role and latest
              resume across 5 non-skippable modules.
            </p>

            <div className="mt-4">
              <ModuleProgressCards currentModule={null} completedModules={[]} />
            </div>

            <div className="mt-5 flex flex-wrap items-end gap-4">
              <div className="min-w-[260px] flex-1">
                <label className="block text-xs font-medium text-slate-700">Target Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTargetRole(preset)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !targetRole.trim()}
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Preparing HR Round...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Interview
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <History className="h-4 w-4 text-brand-600" />
              Test History ({history.length})
            </div>

            {history.length === 0 ? (
              <p className="mt-3 text-xs italic text-slate-400">
                No past interview attempts yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {item.targetRole}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(item.startedAt).toLocaleString()} • {item.interviewStatus}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="rounded-lg bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
                          {item.readinessScore !== null ? `${item.readinessScore}%` : 'In Progress'}
                        </span>
                      </div>
                    </div>
                    {item.moduleScores?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {item.moduleScores.map((ms) => (
                          <span
                            key={ms.module}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {ms.module}: {ms.score}%
                          </span>
                        ))}
                      </div>
                    )}
                    {item.overallFeedback && (
                      <p className="mt-2 text-xs text-slate-600">{item.overallFeedback}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && state && (
        <div className="space-y-5">
          <ModuleProgressCards
            currentModule={mod}
            completedModules={state.session.completedModules}
            moduleScores={state.moduleScores}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    {modCfg?.label}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                    Difficulty: {q?.difficulty || state.session.difficulty}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  Question {state.session.currentQuestion} / {modCfg?.totalInModule}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-32">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Progress</span>
                    <span>{overallProgress}%</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${overallProgress}%` }}
                    />
                  </div>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold ${
                    remainingSeconds <= 60
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  {formatTimer(remainingSeconds)}
                </div>

                <button
                  type="button"
                  disabled={exiting || submitting || advancing}
                  onClick={() => setConfirmExit(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Exit interview
                </button>
              </div>
            </div>

            {confirmExit && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                <span>
                  Exit this interview? It will be marked <strong>Abandoned</strong> in your history
                  with no readiness score, and you can start a new interview afterwards.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={exiting}
                    onClick={() => setConfirmExit(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={exiting}
                    onClick={handleExitInterview}
                    className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {exiting ? 'Exiting...' : 'Confirm Exit'}
                  </button>
                </div>
              </div>
            )}

            {!q && (
              <div className="mt-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <span>Failed to load the current question for {modCfg?.label}.</span>
                <button
                  type="button"
                  onClick={loadInitial}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            )}

            {q && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-slate-900">
                    {q.questionText}
                  </p>
                  {q.metadata?.inputFormat && (
                    <div className="mt-3 text-xs text-slate-700">
                      <span className="font-semibold">Input Format: </span>
                      {q.metadata.inputFormat}
                    </div>
                  )}
                  {q.metadata?.outputFormat && (
                    <div className="mt-1.5 text-xs text-slate-700">
                      <span className="font-semibold">Output Format: </span>
                      {q.metadata.outputFormat}
                    </div>
                  )}
                  {q.metadata?.constraints?.length > 0 && (
                    <div className="mt-2 text-xs text-slate-600">
                      <span className="font-semibold">Constraints: </span>
                      {q.metadata.constraints.join(' • ')}
                    </div>
                  )}
                  {q.metadata?.examples?.length > 0 && (
                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      {q.metadata.examples.map((ex, i) => (
                        <div key={i} className="font-mono text-[11px]">
                          Example {i + 1}: {ex}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {!modCfg?.moduleCompleted && (
                  <>
                    {mod === 'CODING' ? (
                      <CodingEditorPanel
                        languages={state.codingLanguages}
                        language={language}
                        onLanguageChange={setLanguage}
                        code={answerText}
                        onCodeChange={setAnswerText}
                        disabled={submitting}
                      />
                    ) : mod === 'COMMUNICATION' ? (
                      <CommunicationRecorder
                        transcript={answerText}
                        onTranscriptChange={setAnswerText}
                        onStopAndSubmit={handleSubmitAnswer}
                        disabled={submitting}
                        submitting={submitting}
                      />
                    ) : (
                      <textarea
                        rows={6}
                        value={answerText}
                        disabled={submitting}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="Write your answer clearly..."
                        className="w-full rounded-xl border border-slate-300 p-3.5 text-sm focus:border-brand-500 focus:outline-none"
                      />
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={submitting || !answerText.trim()}
                        onClick={handleSubmitAnswer}
                        className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Evaluating with AI...
                          </>
                        ) : (
                          <>
                            {mod === 'COMMUNICATION' ? <Mic className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                            Submit Answer
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}

                {evalData && (
                  <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">AI Evaluation</span>
                      <span className="rounded-md bg-brand-600 px-2.5 py-0.5 font-bold text-white">
                        Score: {evalData.score} / 100
                      </span>
                    </div>
                    <p className="mt-2 text-slate-700">{evalData.feedback}</p>

                    {evalData.codingDetails && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {Object.entries(evalData.codingDetails).map(([k, v]) =>
                          v ? (
                            <div key={k} className="rounded-lg bg-white p-2 border border-slate-200">
                              <span className="font-semibold capitalize text-slate-800">{k}: </span>
                              <span className="text-slate-600">{v}</span>
                            </div>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                )}

                {modCfg?.moduleCompleted && (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                    <span className="text-xs font-semibold text-emerald-800">
                      All {modCfg.totalInModule} questions submitted for {modCfg.label}.
                    </span>
                    <button
                      type="button"
                      disabled={advancing}
                      onClick={handleNextModule}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      {advancing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Loading Next Module...
                        </>
                      ) : (
                        <>
                          {mod === 'COMMUNICATION' ? 'Finish Interview' : 'Next Module'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
