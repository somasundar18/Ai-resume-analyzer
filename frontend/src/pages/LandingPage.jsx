import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, FileSearch, Mic, Sparkles } from 'lucide-react';
import { getDashboardPath, useAuth } from '../lib/authContext.jsx';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 font-bold text-white">
            CP
          </div>
          <span className="text-lg font-bold tracking-tight">Career Pulse</span>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <Link
              to={getDashboardPath(user.role)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-300 hover:text-white"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-20">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-100">
            <Sparkles className="h-3.5 w-3.5" />
            AI Resume Analyzer &amp; Adaptive Interview Agent
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl">
            Measure your job readiness with deterministic precision and AI coaching.
          </h1>
          <p className="mt-5 text-lg text-slate-300">
            Parse your resume, benchmark against real job descriptions and government eligibility
            rules, complete a 5-module adaptive interview, and follow a personalized preparation
            roadmap.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-600"
            >
              Create Candidate Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
            >
              Sign In
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <FileSearch className="h-6 w-6 text-brand-500" />
            <h3 className="mt-4 text-base font-semibold">Resume &amp; JD Match</h3>
            <p className="mt-2 text-sm text-slate-400">
              Extract structured skills, projects, and experience, then score against JDs with
              transparent skill, tech, experience, education, and semantic weights.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <Briefcase className="h-6 w-6 text-brand-500" />
            <h3 className="mt-4 text-base font-semibold">Tech &amp; Gov Job Matching</h3>
            <p className="mt-2 text-sm text-slate-400">
              Ranked Indian Tech Hub roles and deterministic Government job eligibility checks with
              official notifications.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
            <Mic className="h-6 w-6 text-brand-500" />
            <h3 className="mt-4 text-base font-semibold">5-Module Interview</h3>
            <p className="mt-2 text-sm text-slate-400">
              HR, adaptive Technical, Project, Coding, and Voice Communication rounds with
              readiness scoring and roadmap generation.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
