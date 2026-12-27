import { useRef, useState } from 'react';
import { FileText, Loader2, UploadCloud, X } from 'lucide-react';

const MAX_BYTES = 5 * 1024 * 1024;

export default function ResumeDropzone({ onFileSelected, selectedFile, disabled }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const validateAndSelect = (file) => {
    setLocalError('');
    if (!file) return;

    const name = file.name.toLowerCase();
    if (!name.endsWith('.pdf') && !name.endsWith('.docx')) {
      setLocalError('Only PDF and DOCX files are supported.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setLocalError('File size exceeds the 5 MB limit.');
      return;
    }

    onFileSelected(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    validateAndSelect(file);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
          dragging
            ? 'border-brand-500 bg-brand-50'
            : 'border-slate-300 bg-slate-50/70 hover:border-brand-400 hover:bg-slate-50'
        } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={disabled}
          onChange={(e) => validateAndSelect(e.target.files?.[0])}
          className="hidden"
        />

        {disabled ? (
          <Loader2 className="h-10 w-10 animate-spin text-brand-600" />
        ) : (
          <UploadCloud className="h-10 w-10 text-brand-600" />
        )}

        <p className="mt-4 text-sm font-semibold text-slate-800">
          {disabled
            ? 'Parsing resume and extracting profile with AI...'
            : 'Drag and drop your resume here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-500">PDF or DOCX only, up to 5 MB</p>
      </div>

      {localError && (
        <p className="mt-2 text-xs font-medium text-red-600">{localError}</p>
      )}

      {selectedFile && !disabled && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-brand-600" />
            <div>
              <div className="text-sm font-medium text-slate-800">{selectedFile.name}</div>
              <div className="text-xs text-slate-500">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onFileSelected(null)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Remove selected file"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
