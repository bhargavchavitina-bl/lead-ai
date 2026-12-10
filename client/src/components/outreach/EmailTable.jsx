import { Badge } from '../ui/Badge.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';

const EMAIL_STATUS_TONE = {
  Draft: 'neutral',
  'Pending Approval': 'warning',
  Approved: 'cyan',
  Scheduled: 'cyan',
  Sent: 'success',
  Bounced: 'danger',
  Rejected: 'danger',
  Failed: 'danger',
};

export function EmailTable({ emails = [], selectedId, onSelect }) {
  if (emails.length === 0) {
    return (
      <EmptyState
        title="No emails in this tab"
        description="Select another outreach status filter or generate a personalized AI email draft."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800/90 bg-[#0f1629]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0b1120] text-[11px] font-medium text-slate-400">
            <tr>
              <th className="px-4 py-3">Recipient / Company</th>
              <th className="px-3 py-3">Campaign</th>
              <th className="px-3 py-3">Subject</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-4 py-3 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {emails.map((email) => {
              const active = email.id === selectedId;
              return (
                <tr
                  key={email.id}
                  onClick={() => onSelect(email)}
                  className={`cursor-pointer transition-colors hover:bg-slate-800/40 ${
                    active ? 'bg-blue-600/15' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <p className="font-medium text-slate-100">{email.recipientName}</p>
                      {email.emailType === 'FOLLOW_UP' && (
                        <Badge tone="info">Follow-up</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{email.company}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-300">{email.campaignName}</td>
                  <td className="max-w-[220px] truncate px-3 py-3 text-slate-200">{email.subject}</td>
                  <td className="px-3 py-3">
                    <Badge tone={EMAIL_STATUS_TONE[email.status] || 'neutral'}>
                      {email.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-400 whitespace-nowrap">{email.date}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
