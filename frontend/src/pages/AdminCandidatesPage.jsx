import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import { apiFetch } from '../lib/api.js';

export default function AdminCandidatesPage() {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/jobs/admin/candidates')
      .then((res) => setCandidates(res.candidates || []))
      .catch((err) => setError(err.message || 'Failed to load candidates.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout
      title="Candidates & Results"
      subtitle="Candidate analytics across resumes, JD matches, and completed interviews"
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading candidate analytics...
        </div>
      ) : candidates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">No candidates yet</h2>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Candidate</th>
                <th className="px-5 py-3">Resume Score</th>
                <th className="px-5 py-3">Latest JD Match</th>
                <th className="px-5 py-3">Completed Interviews</th>
                <th className="px-5 py-3">Latest Readiness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidates.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-xs text-slate-500">{c.email}</div>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                    {c.resumeScore !== null ? `${c.resumeScore} / 100` : c.hasResume ? 'Uploaded' : '--'}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-700">
                    {c.latestJdMatchPercent !== null
                      ? `${c.latestJdMatchPercent}% (${c.latestJdTitle || 'JD'})`
                      : '--'}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                    {c.completedInterviews}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-bold text-brand-700">
                    {c.latestReadinessScore !== null ? `${c.latestReadinessScore}%` : '--'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}
