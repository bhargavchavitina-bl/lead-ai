import { Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-10 text-xs text-slate-400">
      <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
      <span>{label}</span>
    </div>
  );
}
