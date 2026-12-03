const DOT_TONES = {
  success: 'bg-emerald-400',
  cyan: 'bg-cyan-400',
  warning: 'bg-amber-400',
  danger: 'bg-rose-400',
  neutral: 'bg-slate-500',
  info: 'bg-blue-400',
};

export function StatusIndicator({ label, tone = 'neutral', pulse = false, className = '' }) {
  const dotClass = DOT_TONES[tone] || DOT_TONES.neutral;

  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium text-slate-200 ${className}`}>
      <span className="relative flex h-2 w-2">
        {pulse && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${dotClass}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dotClass}`} />
      </span>
      {label}
    </span>
  );
}
