import { CheckCircle2, Lock, PlayCircle } from 'lucide-react';

const MODULES = [
  { key: 'HR', label: '1. HR', subtitle: '3 Qs • 10m' },
  { key: 'TECHNICAL', label: '2. Technical', subtitle: '4 Qs • 10m' },
  { key: 'PROJECT', label: '3. Project', subtitle: '3 Qs • 10m' },
  { key: 'CODING', label: '4. Coding', subtitle: '1 Q • 20m' },
  { key: 'COMMUNICATION', label: '5. Communication', subtitle: '2 Qs • 10m' },
];

export default function ModuleProgressCards({ currentModule, completedModules = [], moduleScores = [] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {MODULES.map((m) => {
        const isCompleted = completedModules.includes(m.key);
        const isActive = currentModule === m.key;
        const scoreObj = moduleScores.find((s) => s.module === m.key);

        return (
          <div
            key={m.key}
            className={`rounded-xl border p-3.5 transition ${
              isActive
                ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-600'
                : isCompleted
                ? 'border-emerald-200 bg-emerald-50/40'
                : 'border-slate-200 bg-white opacity-75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">{m.label}</span>
              {isCompleted ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : isActive ? (
                <PlayCircle className="h-4 w-4 text-brand-600" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-slate-400" />
              )}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>{m.subtitle}</span>
              {scoreObj && (
                <span className="font-semibold text-slate-800">{scoreObj.score}%</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
