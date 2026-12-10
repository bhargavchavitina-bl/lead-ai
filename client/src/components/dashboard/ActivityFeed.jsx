import { Activity } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card.jsx';

const STATUS_BADGE = {
  Success: 'success',
  Info: 'cyan',
  Warning: 'warning',
  Error: 'danger',
};

export function ActivityFeed({ logs = [], limit = 6 }) {
  const visibleLogs = logs.slice(0, limit);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-400" />
          <CardTitle>Recent Agent Activity</CardTitle>
        </div>
        <Link to="/settings?section=activity" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
          View all &rarr;
        </Link>
      </CardHeader>

      <CardContent className="divide-y divide-slate-800/70 p-0">
        {visibleLogs.map((log) => (
          <div key={log.id} className="flex items-start justify-between gap-3 px-5 py-3">
            <div className="min-w-0 space-y-0.5">
              <p className="truncate text-xs font-medium text-slate-200">{log.action}</p>
              <p className="truncate text-[11px] text-slate-400">
                {log.lead} &middot; {log.campaign}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Badge tone={STATUS_BADGE[log.status] || 'neutral'}>{log.status}</Badge>
              <span className="text-[10px] text-slate-500">{log.timestamp.slice(11, 16)}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
