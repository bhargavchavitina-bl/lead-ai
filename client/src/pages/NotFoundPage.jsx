import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-slate-800 bg-[#0f1629] p-8">
      <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
        404 &middot; Route Not Found
      </span>
      <h1 className="text-xl font-semibold text-slate-100">
        This page does not exist
      </h1>
      <p className="text-sm text-slate-400">
        Check the URL or return to the Autonomous Lead Agent overview dashboard.
      </p>
      <Link
        to="/"
        className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3.5 py-2 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/25"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Return to Overview
      </Link>
    </div>
  );
}
