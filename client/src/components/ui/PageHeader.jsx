import { Badge } from './Badge.jsx';

export function PageHeader({ title, description, demoLabel, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
            {title}
          </h1>
          {demoLabel && <Badge tone="cyan">{demoLabel}</Badge>}
        </div>
        {description && (
          <p className="max-w-3xl text-xs text-slate-400 sm:text-sm">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}
