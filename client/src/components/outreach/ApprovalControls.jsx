import { Check, Save, XCircle } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export function ApprovalControls({
  isEditing,
  status,
  onToggleEdit,
  onSaveDraft,
  onApprove,
  onReject,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {isEditing ? (
        <>
          <Button variant="primary" size="xs" onClick={onSaveDraft}>
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </Button>
          <Button variant="ghost" size="xs" onClick={onToggleEdit}>
            Cancel
          </Button>
        </>
      ) : (
        <Button variant="secondary" size="xs" onClick={onToggleEdit}>
          Edit
        </Button>
      )}

      {status !== 'Sent' && (
        <Button variant="success" size="xs" onClick={onApprove}>
          <Check className="h-3.5 w-3.5" />
          Approve (Demo)
        </Button>
      )}

      {status !== 'Draft' && status !== 'Sent' && (
        <Button variant="danger" size="xs" onClick={onReject}>
          <XCircle className="h-3.5 w-3.5" />
          Reject
        </Button>
      )}
    </div>
  );
}
