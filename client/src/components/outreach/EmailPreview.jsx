import { AlertTriangle, CheckCircle2, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';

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

export function EmailPreview({ email }) {
  if (!email) return null;

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-slate-400">
            <Mail className="h-3.5 w-3.5 text-cyan-400" />
            <span>
              To: <strong className="text-slate-200">{email.recipientName}</strong> &lt;
              {email.recipientEmail}&gt;
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-100">{email.subject}</p>
          <p className="text-[11px] text-slate-400">
            {email.company} &middot; {email.campaignName} &middot; {email.date}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {email.aiGenerated && <Badge tone="info">AI Draft</Badge>}
          <Badge tone={EMAIL_STATUS_TONE[email.status] || 'neutral'}>{email.status}</Badge>
        </div>
      </div>

      {email.approvedAt && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            Approved by <strong>{email.approvedByName || 'Operator'}</strong> on{' '}
            {new Date(email.approvedAt).toLocaleString()}
          </span>
        </div>
      )}

      {email.gmailMessageId && (
        <div className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-200">
          Gmail Message ID: <code>{email.gmailMessageId}</code>
          {email.gmailThreadId ? (
            <span className="ml-2 text-cyan-300/80">· Thread: <code>{email.gmailThreadId}</code></span>
          ) : null}
        </div>
      )}

      {email.errorMessage && (
        <div className="flex items-start gap-2 rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{email.errorMessage}</span>
        </div>
      )}

      {email.rejectionReason && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          Rejection note: {email.rejectionReason}
        </div>
      )}

      <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4 leading-relaxed whitespace-pre-wrap text-slate-200">
        {email.body}
      </div>

      {(email.verifiedFactsUsed?.length > 0 || email.assumptionsUsed?.length > 0) && (
        <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
          <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Facts Cited ({email.verifiedFactsUsed?.length || 0})
            </p>
            {email.verifiedFactsUsed?.length ? (
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                {email.verifiedFactsUsed.map((item, i) => (
                  <li key={i}>
                    {typeof item === 'string' ? item : item.fact}
                    {item?.source ? <span className="text-slate-500"> ({item.source})</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-slate-500">None cited.</p>
            )}
          </div>

          <div className="rounded-md border border-amber-500/20 bg-amber-500/5 p-3">
            <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Assumptions / Hypotheses ({email.assumptionsUsed?.length || 0})
            </p>
            {email.assumptionsUsed?.length ? (
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                {email.assumptionsUsed.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-slate-500">None made.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
