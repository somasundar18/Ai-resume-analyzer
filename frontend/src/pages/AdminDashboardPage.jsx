import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Briefcase, Building2, FileText, Mic, Users } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/jobs/admin/overview')
      .then((res) => setOverview(res.overview))
      .catch((err) => setError(err.message || 'Failed to load overview.'));
  }, []);

  const stats = overview
    ? [
        { label: 'Registered Candidates', value: overview.candidateCount, icon: Users },
        { label: 'Active Resumes', value: overview.resumeCount, icon: FileText },
        { label: 'Active Tech Jobs', value: overview.activeJobCount, icon: Briefcase },
        { label: 'Active Gov Jobs', value: overview.activeGovJobCount, icon: Building2 },
        { label: 'Completed Interviews', value: overview.completedInterviewCount, icon: Mic },
        {
          label: 'Avg Readiness Score',
          value: overview.avgReadinessScore !== null ? `${overview.avgReadinessScore}%` : '--',
          icon: Award,
        },
      ]
    : [];

  const cards = [
    {
      to: '/admin/jobs',
      title: 'Manage Jobs',
      desc: 'Add, edit, or remove predefined tech hub jobs and requirements.',
      icon: Briefcase,
    },
    {
      to: '/admin/government-jobs',
      title: 'Government Jobs & Rules',
      desc: 'Manage government dataset entries, eligibility rules, and closing dates.',
      icon: Building2,
    },
    {
      to: '/admin/candidates',
      title: 'Candidates & Analytics',
      desc: 'Review registered candidates, resume scores, JD matches, and interview results.',
      icon: Users,
    },
  ];

  return (
    <AppLayout
      title="Admin Dashboard"
      subtitle="Platform analytics, job datasets, and eligibility rules"
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {overview && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.label}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">{s.label}</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{s.value}</div>
                </div>
                <Icon className="h-6 w-6 text-brand-600" />
              </div>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-500"
            >
              <Icon className="h-6 w-6 text-brand-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">{card.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{card.desc}</p>
            </Link>
          );
        })}
      </div>
    </AppLayout>
  );
}
