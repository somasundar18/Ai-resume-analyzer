import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Code2,
  FileText,
  FolderGit2,
  GraduationCap,
  Layers,
  Sparkles,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import ProfileSectionCard from '../components/resume/ProfileSectionCard.jsx';
import { apiFetch } from '../lib/api.js';

function SkillPills({ items, variant = 'slate' }) {
  const styles =
    variant === 'brand'
      ? 'bg-brand-50 text-brand-700 border-brand-200'
      : variant === 'emerald'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, idx) => (
        <span
          key={`${item}-${idx}`}
          className={`rounded-full border px-3 py-1 text-xs font-medium ${styles}`}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

export default function ResumeProfilePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/resume/profile')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load resume profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const profile = data?.profile;
  const resume = data?.resume;

  return (
    <AppLayout
      title="Resume Profile"
      subtitle="Structured profile extracted from your latest uploaded resume"
    >
      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading resume profile...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && !profile && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">No resume uploaded yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Upload a PDF or DOCX resume to extract your skills, projects, education, and experience.
          </p>
          <Link
            to="/candidate/resume/upload"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Upload className="h-4 w-4" />
            Upload Resume
          </Link>
        </div>
      )}

      {!loading && !error && profile && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-brand-600" />
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Latest Resume ({resume?.fileType?.toUpperCase()})
                </div>
                <div className="text-xs text-slate-500">
                  Uploaded {resume?.createdAt ? new Date(resume.createdAt).toLocaleString() : ''}
                  {profile.hasEmbedding ? ' • Vector embedding stored' : ''}
                </div>
              </div>
            </div>
            <Link
              to="/candidate/resume/upload"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload New Version
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <ProfileSectionCard
              icon={Sparkles}
              title="All Skills"
              isEmpty={!profile.skills?.length}
              emptyText="No general skills found in resume."
            >
              <SkillPills items={profile.skills} />
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={Code2}
              title="Technical Skills"
              isEmpty={!profile.technicalSkills?.length}
              emptyText="No technical skills found in resume."
            >
              <SkillPills items={profile.technicalSkills} variant="brand" />
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={Users}
              title="Soft Skills"
              isEmpty={!profile.softSkills?.length}
              emptyText="No soft skills found in resume."
            >
              <SkillPills items={profile.softSkills} variant="emerald" />
            </ProfileSectionCard>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <ProfileSectionCard
              icon={GraduationCap}
              title="Education"
              isEmpty={!profile.education?.length}
              emptyText="No education details found in resume."
            >
              <ul className="space-y-3">
                {profile.education.map((edu, idx) => (
                  <li key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-sm font-semibold text-slate-900">
                      {edu.degree || 'Degree not specified'}
                    </div>
                    <div className="text-xs text-slate-600">{edu.institution}</div>
                    <div className="mt-1 flex gap-3 text-xs text-slate-500">
                      {edu.year && <span>Year: {edu.year}</span>}
                      {edu.score && <span>Score: {edu.score}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={Briefcase}
              title="Experience"
              isEmpty={!profile.experience?.length}
              emptyText="No work experience found in resume."
            >
              <ul className="space-y-3">
                {profile.experience.map((exp, idx) => (
                  <li key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-sm font-semibold text-slate-900">{exp.role || 'Role'}</div>
                    <div className="text-xs text-slate-600">
                      {exp.company} {exp.duration ? `• ${exp.duration}` : ''}
                    </div>
                    {exp.description && (
                      <p className="mt-1.5 text-xs text-slate-600">{exp.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={FolderGit2}
              title="Projects"
              isEmpty={!profile.projects?.length}
              emptyText="No projects found in resume."
            >
              <ul className="space-y-3">
                {profile.projects.map((proj, idx) => (
                  <li key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-sm font-semibold text-slate-900">{proj.title}</div>
                    {proj.description && (
                      <p className="mt-1 text-xs text-slate-600">{proj.description}</p>
                    )}
                    {proj.technologies?.length > 0 && (
                      <div className="mt-2">
                        <SkillPills items={proj.technologies} variant="brand" />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={Layers}
              title="Internships"
              isEmpty={!profile.internships?.length}
              emptyText="No internships found in resume."
            >
              <ul className="space-y-3">
                {profile.internships.map((intern, idx) => (
                  <li key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-sm font-semibold text-slate-900">
                      {intern.role || 'Intern'}
                    </div>
                    <div className="text-xs text-slate-600">
                      {intern.company} {intern.duration ? `• ${intern.duration}` : ''}
                    </div>
                    {intern.description && (
                      <p className="mt-1.5 text-xs text-slate-600">{intern.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={Award}
              title="Certifications"
              isEmpty={!profile.certifications?.length}
              emptyText="No certifications found in resume."
            >
              <ul className="space-y-2">
                {profile.certifications.map((cert, idx) => (
                  <li key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                    <div className="font-semibold text-slate-900">{cert.name}</div>
                    {(cert.issuer || cert.year) && (
                      <div className="text-xs text-slate-500">
                        {[cert.issuer, cert.year].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </ProfileSectionCard>

            <ProfileSectionCard
              icon={Trophy}
              title="Achievements"
              isEmpty={!profile.achievements?.length}
              emptyText="No achievements found in resume."
            >
              <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                {profile.achievements.map((ach, idx) => (
                  <li key={idx}>{ach}</li>
                ))}
              </ul>
            </ProfileSectionCard>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
