import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { sql } from '@codemirror/lang-sql';
import { cpp } from '@codemirror/lang-cpp';

function getLanguageExtension(lang) {
  switch ((lang || '').toLowerCase()) {
    case 'python':
      return [python()];
    case 'java':
      return [java()];
    case 'sql':
      return [sql()];
    case 'c++':
      return [cpp()];
    default:
      return [javascript({ jsx: false })];
  }
}

export default function CodingEditorPanel({
  languages = ['JavaScript', 'Python', 'Java', 'C++', 'SQL'],
  language,
  onLanguageChange,
  code,
  onCodeChange,
  disabled,
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-700">Language:</label>
          <select
            value={language}
            disabled={disabled}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
          >
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] text-slate-500">
          AI code review only (no code execution)
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-300">
        <CodeMirror
          value={code}
          height="280px"
          extensions={getLanguageExtension(language)}
          onChange={(val) => onCodeChange(val)}
          editable={!disabled}
          theme="light"
        />
      </div>
    </div>
  );
}
