import { Check, CheckCircle2, Edit3, Send, XCircle } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';

export function FollowUpDetails({
  followUp,
  gmailConnected = false,
  onClose,
  onEdit,
  onApprove,
  onSend,
  onComplete,
  onCancel,
}) {
  if (!followUp) return null;

  const active = followUp.status !== 'Completed' && followUp.status !== 'Cancelled';

  return (
    <Drawer
      isOpen={Boolean(followUp)}
      onClose={onClose}
      title={`${followUp.leadName} — ${followUp.company}`}
      subtitle={`Follow-up #${followUp.followUpNumber} · ${followUp.campaignName}`}
      footer={
        <>
          {active && (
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
          )}
          {active && onApprove && followUp.status !== 'Approved' && !followUp.leadOptedOut && (
            <Button variant="success" onClick={() => onApprove(followUp)}>
              <Check className="h-3.5 w-3.5" />
              Approve
            </Button>
          )}
          {followUp.status === 'Approved' && onSend && (
            <Button
              variant="primary"
              disabled={!gmailConnected || followUp.leadOptedOut}
              onClick={() => onSend(followUp)}
            >
              <Send className="h-3.5 w-3.5" />
              Send via Gmail
            </Button>
          )}
          {active && (
            <>
              <Button variant="outline" onClick={() => onComplete(followUp)}>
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
          <div className="flex items-center gap-2">
            {followUp.aiGenerated && <Badge tone="info">AI Generated</Badge>}
            <Badge tone="cyan">{followUp.status}</Badge>
          </div>
        </div>

        {followUp.cancelledReason && (
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-rose-200">
            Cancellation note: {followUp.cancelledReason}
          </div>
        )}

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <p className="font-semibold text-slate-200">Subject</p>
          <p className="text-slate-300">{followUp.subject || '(No subject)'}</p>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <p className="font-semibold text-slate-200">Follow-up Message Copy</p>
          <p className="leading-relaxed whitespace-pre-wrap text-slate-300">{followUp.messagePreview}</p>
        </div>

        {(followUp.attemptCount > 0 || followUp.lastError || followUp.nextRetryAt || followUp.executions?.length > 0) && (
          <div className="space-y-2.5 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-200">Execution & Retry History</p>
              <span className="text-[11px] text-slate-400">
                Attempts: {followUp.attemptCount || 0}/{followUp.maxAttempts || 3}
              </span>
            </div>
            {followUp.nextRetryAt && (
              <p className="text-[11px] text-amber-300">
                Next automatic retry: {new Date(followUp.nextRetryAt).toLocaleString()}
              </p>
            )}
            {followUp.lastError && (
              <div className="rounded border border-rose-500/25 bg-rose-500/10 p-2 text-[11px] text-rose-200">
                Last error: {followUp.lastError}
              </div>
            )}
            {Array.isArray(followUp.executions) && followUp.executions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {followUp.executions.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-[#080d1a] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-medium text-slate-200">
                      Attempt #{ex.attemptNumber} · {ex.status}
                    </span>
                    <span className="text-slate-400">
                      {ex.executedAt ? new Date(ex.executedAt).toLocaleString() : ''}
                    </span>
                    {ex.errorMessage && (
                      <span className="w-full text-rose-300">{ex.errorMessage}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}
