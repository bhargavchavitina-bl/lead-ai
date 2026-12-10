import { Check, Loader2, Save, Send, XCircle } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export function ApprovalControls({
  isEditing,
  status,
  busy = false,
  gmailConnected = false,
  onToggleEdit,
  onSaveDraft,
  onApprove,
  onReject,
  onSend,
}) {
  const isFinal = status === 'Sent' || status === 'Bounced';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isFinal &&
        (isEditing ? (
          <>
            <Button variant="primary" size="xs" disabled={busy} onClick={onSaveDraft}>
              <Save className="h-3.5 w-3.5" />
              Save Draft
            </Button>
            <Button variant="ghost" size="xs" disabled={busy} onClick={onToggleEdit}>
              Cancel
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="xs" disabled={busy} onClick={onToggleEdit}>
            Edit
          </Button>
        ))}

      {!isFinal && status !== 'Approved' && (
        <Button variant="success" size="xs" disabled={busy} onClick={onApprove}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Approve
        </Button>
      )}

      {status === 'Approved' && onSend && (
        <Button
          variant="primary"
          size="xs"
          disabled={busy || !gmailConnected}
          title={
            gmailConnected
              ? 'Send approved email via connected Gmail account'
              : 'Connect Gmail in Settings before sending'
          }
          onClick={onSend}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send via Gmail
        </Button>
      )}

      {!isFinal && status !== 'Rejected' && (
        <Button variant="danger" size="xs" disabled={busy} onClick={onReject}>
          <XCircle className="h-3.5 w-3.5" />
          Reject
        </Button>
      )}
    </div>
  );
}
