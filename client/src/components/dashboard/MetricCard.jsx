import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Card, CardContent } from '../ui/Card.jsx';

export function MetricCard({
  title,
  value,
  trend,
  trendDirection = 'up',
  comparison = 'vs last 30 days',
  icon: Icon,
  accentClass = 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
}) {
  const isPositive = trendDirection === 'up';

  return (
    <Card className="transition-colors hover:border-slate-700/90">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-400">{title}</p>
            <p className="text-2xl font-semibold tracking-tight text-slate-50">{value}</p>
          </div>
          {Icon && (
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${accentClass}`}
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-medium ${
              isPositive
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {isPositive ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {trend}
          </span>
          <span className="text-slate-500">{comparison}</span>
        </div>
      </CardContent>
    </Card>
  );
}
