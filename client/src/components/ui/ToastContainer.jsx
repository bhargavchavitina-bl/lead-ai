import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const TOAST_STYLES = {
  success: {
    border: 'border-emerald-500/35 bg-[#0f1629]',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
  info: {
    border: 'border-cyan-500/35 bg-[#0f1629]',
    icon: Info,
    iconColor: 'text-cyan-400',
  },
  warning: {
    border: 'border-amber-500/35 bg-[#0f1629]',
    icon: AlertTriangle,
    iconColor: 'text-amber-400',
  },
};

export function ToastContainer({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed top-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const cfg = TOAST_STYLES[toast.tone] || TOAST_STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-xl ${cfg.border}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-100">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-400">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
