import { CalendarClock, Edit3, Eye, Trash2, XCircle } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';

const FOLLOW_UP_TONE = {
  'Due Today': 'warning',
  Upcoming: 'cyan',
  Scheduled: 'info',
  Completed: 'success',
  Cancelled: 'danger',
};

export function FollowUpTable({ followUps = [], onView, onEdit, onCancel, onDelete }) {
  if (followUps.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="No follow-ups found"
        description="Adjust your status tab or search term to see scheduled follow-ups."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800/90 bg-[#0f1629]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0b1120] text-[11px] font-medium text-slate-400">
            <tr>
              <th className="px-4 py-3">Lead &amp; Company</th>
              <th className="px-3 py-3">Campaign</th>
              <th className="px-3 py-3">Step</th>
              <th className="px-3 py-3">Scheduled Date</th>
              <th className="px-3 py-3">Message Preview</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {followUps.map((fu) => (
              <tr key={fu.id} className="transition-colors hover:bg-slate-800/40">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-100">{fu.leadName}</p>
                  <p className="text-[11px] text-slate-400">{fu.company}</p>
                </td>
                <td className="px-3 py-3 text-slate-300">{fu.campaignName}</td>
                <td className="px-3 py-3 text-slate-200">#{fu.followUpNumber}</td>
                <td className="px-3 py-3 text-slate-200 whitespace-nowrap">{fu.scheduledDate}</td>
                <td className="max-w-[260px] truncate px-3 py-3 text-slate-400">{fu.messagePreview}</td>
                <td className="px-3 py-3">
                  <Badge tone={FOLLOW_UP_TONE[fu.status] || 'neutral'}>{fu.status}</Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button variant="ghost" size="xs" onClick={() => onView(fu)} title="View details">
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => onEdit(fu)} title="Edit schedule">
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    {fu.status !== 'Cancelled' && fu.status !== 'Completed' && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onCancel(fu)}
                        title="Cancel follow-up"
                        className="text-amber-400 hover:text-amber-300"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {onDelete && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onDelete(fu)}
                        title="Delete follow-up"
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
