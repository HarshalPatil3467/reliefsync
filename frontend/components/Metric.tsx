export function Metric({
  label,
  value,
  delta,
  icon,
  borderClass,
  source,
}: {
  label: string;
  value: string | number;
  delta?: string;
  icon?: React.ReactNode;
  borderClass?: string;
  source?: string;
}) {
  return (
    <div className="card p-5 rounded-xl bg-white border border-slate-200/80 hover:border-slate-300 transition-all shadow-xs flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-medium text-slate-500 tracking-normal block">
            {label}
          </span>
          <div className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight mt-1.5 tabular-nums">
            {value}
          </div>
        </div>
        {icon && (
          <div className="w-9 h-9 rounded-lg bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200/60">
            {icon}
          </div>
        )}
      </div>

      {(delta || source) && (
        <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
          {source && <span className="text-slate-400 truncate text-[11px]">{source}</span>}
          {delta && (
            <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md text-[11px] border border-emerald-200/60 ml-auto">
              {delta}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
