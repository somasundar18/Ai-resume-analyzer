import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, RefreshCw, Sparkles } from 'lucide-react';
import AppLayout from '../components/auth/AppLayout.jsx';
import ResumeDropzone from '../components/resume/ResumeDropzone.jsx';
import { apiFetch } from '../lib/api.js';

export default function ResumeUploadPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleUpload = async () => {
    if (!file) return;
    setError('');
    setSuccess(false);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('resume', file);

      await apiFetch('/api/resume/upload', {
        method: 'POST',
        body: formData,
      });

      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Failed to upload and analyze resume. Please retry.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppLayout
      title="Upload Resume"
      subtitle="Upload your PDF or DOCX resume to extract your structured profile"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <ResumeDropzone
            selectedFile={file}
            onFileSelected={(nextFile) => {
              setFile(nextFile);
              setError('');
              setSuccess(false);
            }}
            disabled={uploading}
          />

          {error && (
            <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {file && (
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={uploading}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              )}
            </div>
          )}

          {success && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Resume parsed and profile saved successfully.</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/candidate/resume/profile')}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                View Profile
              </button>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <Link
              to="/candidate/resume/profile"
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              View latest extracted profile &rarr;
            </Link>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {uploading ? 'Analyzing...' : 'Upload & Extract Profile'}
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
