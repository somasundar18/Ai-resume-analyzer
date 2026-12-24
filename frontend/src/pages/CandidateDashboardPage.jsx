import { Link } from 'react-router-dom';
import { Briefcase, FileText, Map, Mic, Upload } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { useAuth } from '../lib/authContext.jsx';

export default function CandidateDashboardPage() {
  const { user } = useAuth();

  const quickLinks = [
    {
      to: '/candidate/resume/upload',
      title: 'Upload Resume',
      desc: 'Upload PDF or DOCX to extract your structured profile.',
      icon: Upload,
    },
    {
      to: '/candidate/jd/select',
      title: 'JD Matching',
      desc: 'Compare your resume against a custom or predefined JD.',
      icon: Briefcase,
    },
    {
      to: '/candidate/interview',
      title: '5-Module Interview',
      desc: 'Complete HR, Technical, Project, Coding, and Voice rounds.',
      icon: Mic,
    },
    {
      to: '/candidate/roadmap',
      title: 'Preparation Roadmap',
      desc: 'View your phased learning and skill-gap roadmap.',
      icon: Map,
    },
  ];

  return (
    <AppLayout title="Candidate Dashboard" subtitle={`Welcome back, ${user?.name || 'Candidate'}`}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quickLinks.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-500"
            >
              <Icon className="h-6 w-6 text-brand-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">{card.title}</h2>
              <p className="mt-1 text-xs text-slate-500">{card.desc}</p>
            </Link>
          );
        })}
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <FileText className="h-4 w-4 text-brand-600" />
          Getting Started
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Start by uploading your resume in PDF or DOCX format. Once parsed, you can run JD
          matching, explore tech and government job recommendations, and take the 5-module adaptive
          interview.
        </p>
      </div>
    </AppLayout>
  );
}
