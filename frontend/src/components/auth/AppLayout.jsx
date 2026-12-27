import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Compass,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Mic,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '../../lib/authContext.jsx';

const CANDIDATE_NAV = [
  { to: '/candidate/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/candidate/resume/upload', label: 'Upload Resume', icon: Upload },
  { to: '/candidate/resume/profile', label: 'Resume Profile', icon: FileText },
  { to: '/candidate/jd/select', label: 'Select JD', icon: Briefcase },
  { to: '/candidate/jd/match', label: 'JD Match', icon: Sparkles },
  { to: '/candidate/recommendations/jobs', label: 'Job Matches', icon: Compass },
  { to: '/candidate/recommendations/gov-jobs', label: 'Gov Jobs', icon: Building2 },
  { to: '/candidate/recommendations/learning', label: 'Learning', icon: GraduationCap },
  { to: '/candidate/interview', label: 'Interview', icon: Mic },
  { to: '/candidate/roadmap', label: 'Roadmap', icon: Map },
];

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/jobs', label: 'Manage Jobs', icon: Briefcase },
  { to: '/admin/government-jobs', label: 'Gov Jobs & Rules', icon: Building2 },
  { to: '/admin/candidates', label: 'Candidates', icon: Users },
];

export default function AppLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = user?.role === 'admin' ? ADMIN_NAV : CANDIDATE_NAV;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white font-bold">
            CP
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">Career Pulse</div>
            <div className="text-xs capitalize text-slate-500">{user?.role} Portal</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 truncate text-xs text-slate-500">
            <div className="font-semibold text-slate-800 truncate">{user?.name}</div>
            <div className="truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 md:hidden"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
