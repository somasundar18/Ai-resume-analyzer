export default function ProfileSectionCard({ icon: Icon, title, isEmpty, emptyText, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        {Icon && <Icon className="h-4 w-4 text-brand-600" />}
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>

      <div className="mt-4">
        {isEmpty ? (
          <p className="text-sm italic text-slate-400">{emptyText || 'No entries extracted.'}</p>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
