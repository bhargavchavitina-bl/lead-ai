import { CheckCircle2, Edit3, XCircle } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';

export function FollowUpDetails({ followUp, onClose, onEdit, onComplete, onCancel }) {
  if (!followUp) return null;

  return (
    <Drawer
      isOpen={Boolean(followUp)}
      onClose={onClose}
      title={`${followUp.leadName} — ${followUp.company}`}
      subtitle={`Follow-up #${followUp.followUpNumber} · ${followUp.campaignName}`}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              onClose();
              onEdit(followUp);
            }}
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Schedule
          </Button>
          {followUp.status !== 'Completed' && followUp.status !== 'Cancelled' && (
            <>
              <Button variant="success" onClick={() => onComplete(followUp)}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Completed
              </Button>
              <Button variant="danger" onClick={() => onCancel(followUp)}>
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-5 text-xs">
        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <div>
            <p className="text-slate-400">Scheduled Date</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-100">{followUp.scheduledDate}</p>
          </div>
          <Badge tone="cyan">{followUp.status}</Badge>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <p className="font-semibold text-slate-200">Subject</p>
          <p className="text-slate-300">{followUp.subject}</p>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <p className="font-semibold text-slate-200">Scheduled Follow-up Copy (Demo)</p>
          <p className="leading-relaxed whitespace-pre-wrap text-slate-300">{followUp.messagePreview}</p>
        </div>
      </div>
    </Drawer>
  );
}
