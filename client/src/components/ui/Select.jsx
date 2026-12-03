import { ChevronDown } from 'lucide-react';

export function Select({
  label,
  options = [],
  className = '',
  id,
  error,
  ...props
}) {
  const selectId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-slate-300">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          className={`w-full appearance-none rounded-lg border bg-[#0b1120] py-2 pr-8 pl-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
            error ? 'border-rose-500/60' : 'border-slate-800 hover:border-slate-700'
          } ${className}`}
          {...props}
        >
          {options.map((opt) => {
            const value = typeof opt === 'string' ? opt : opt.value;
            const text = typeof opt === 'string' ? opt : opt.label;
            return (
              <option key={value} value={value} className="bg-[#0f1629] text-slate-100">
                {text}
              </option>
            );
          })}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
