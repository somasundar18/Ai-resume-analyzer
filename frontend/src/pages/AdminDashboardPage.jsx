import { Link } from 'react-router-dom';
import { Briefcase, Building2, Users } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';

export default function AdminDashboardPage() {
  const cards = [
    {
      to: '/admin/jobs',
      title: 'Manage Predefined Jobs',
      desc: 'Edit the 5 predefined jobs, JD text, and skill requirements.',
      icon: Briefcase,
    },
    {
      to: '/admin/government-jobs',
      title: 'Government Jobs & Rules',
      desc: 'Manage government dataset entries and eligibility rules.',
      icon: Building2,
    },
    {
      to: '/admin/candidates',
      title: 'Candidates & Analytics',
      desc: 'Review registered candidates, resume scores, and interview results.',
      icon: Users,
    },
  ];

  return (
    <AppLayout title="Admin Dashboard" subtitle="Manage jobs, eligibility rules, and candidate analytics">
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
