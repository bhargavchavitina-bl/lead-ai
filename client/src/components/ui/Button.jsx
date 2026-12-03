const VARIANT_CLASSES = {
  primary:
    'bg-blue-600 text-white hover:bg-blue-500 border border-blue-500/60 shadow-sm shadow-blue-950/50',
  cyan:
    'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 border border-cyan-500/35',
  secondary:
    'bg-[#141d35] text-slate-200 hover:bg-slate-800 border border-slate-700/80',
  outline:
    'bg-transparent text-slate-300 hover:bg-slate-800/60 border border-slate-700/80',
  ghost:
    'bg-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent',
  danger:
    'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/35',
  success:
    'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/35',
};

const SIZE_CLASSES = {
  xs: 'px-2.5 py-1 text-xs gap-1.5',
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-3.5 py-2 text-sm gap-2',
  lg: 'px-4 py-2.5 text-sm gap-2',
};

export function Button({
  children,
  variant = 'secondary',
  size = 'sm',
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary} ${SIZE_CLASSES[size] || SIZE_CLASSES.sm} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
