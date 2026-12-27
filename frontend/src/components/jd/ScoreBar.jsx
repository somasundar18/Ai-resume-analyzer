export default function ScoreBar({ label, score, max = 100, subtitle, inactive = false }) {
  const pct = inactive || score === null ? 0 : Math.min(100, Math.max(0, (score / max) * 100));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-800">{label}</span>
          {subtitle && <span className="text-slate-400">{subtitle}</span>}
        </div>
        <span className="font-semibold text-slate-900">
          {inactive || score === null
            ? 'Not required'
            : max === 100
            ? `${score}%`
            : `${score} / ${max}`}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${
            inactive ? 'bg-slate-200' : 'bg-brand-600'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
