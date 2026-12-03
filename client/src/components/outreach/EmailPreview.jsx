import { Mail } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';

const EMAIL_STATUS_TONE = {
  Draft: 'neutral',
  'Pending Approval': 'warning',
  Scheduled: 'cyan',
  Sent: 'success',
  Failed: 'danger',
};

export function EmailPreview({ email }) {
  if (!email) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Mail className="h-3.5 w-3.5 text-cyan-400" />
            <span>
              To: <strong className="text-slate-200">{email.recipientName}</strong> &lt;{email.recipientEmail}&gt;
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-100">{email.subject}</p>
          <p className="text-[11px] text-slate-400">
            {email.company} &middot; {email.campaignName} &middot; {email.date}
          </p>
        </div>

        <Badge tone={EMAIL_STATUS_TONE[email.status] || 'neutral'}>{email.status}</Badge>
      </div>

      <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
        {email.body}
      </div>
    </div>
  );
}
