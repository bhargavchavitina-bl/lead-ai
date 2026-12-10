import { useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Ban,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MailCheck,
  MailOpen,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Textarea } from '../ui/Input.jsx';
import { ReplyClassificationBadge } from './ReplyClassificationBadge.jsx';

export function ConversationView({
  conversation,
  onToggleRead,
  onToggleArchive,
  onReclassify,
  onOptOutLead,
  onQueueReplyDraft,
  onRescheduleOoo,
  onSendDemoReply,
}) {
  const [replyBody, setReplyBody] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);

  useEffect(() => {
    setReplyBody('');
  }, [conversation?.id]);

  if (!conversation) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center rounded-lg border border-slate-800 bg-[#0f1629] p-8 text-xs text-slate-400">
        Select a conversation thread or sync Gmail replies to view AI intent classification and next actions.
      </div>
    );
  }

  const handleSaveNote = (e) => {
    e.preventDefault();
    if (!replyBody.trim()) return;
    onSendDemoReply(conversation.id, replyBody.trim());
    setReplyBody('');
  };

  const handleQueueDraft = async () => {
    if (!onQueueReplyDraft) return;
    const text = replyBody.trim() || conversation.suggestedReply?.trim();
    if (!text) return;
    setQueueBusy(true);
    try {
      await onQueueReplyDraft(conversation.id, { body: text });
      setReplyBody('');
    } finally {
      setQueueBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col rounded-lg border border-slate-800/90 bg-[#0f1629]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-slate-100">
              {conversation.subject}
            </h2>
            <ReplyClassificationBadge classification={conversation.classification} />
            {conversation.aiConfidence !== null && (
              <Badge tone="info">{conversation.aiConfidence}% confidence</Badge>
            )}
            {conversation.objectionTopic && (
              <Badge tone="warning">Topic: {conversation.objectionTopic}</Badge>
            )}
            {conversation.outOfOfficeUntil && (
              <Badge tone="cyan">Returns ~{conversation.outOfOfficeUntil}</Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {conversation.contactName} ({conversation.contactEmail || 'No email'}) &middot;{' '}
            {conversation.company}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onReclassify && (
            <Button
              variant="secondary"
              size="xs"
              disabled={classifying}
              onClick={async () => {
                setClassifying(true);
                try {
                  await onReclassify(conversation.id);
                } finally {
                  setClassifying(false);
                }
              }}
            >
              {classifying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              )}
              Classify with Gemini
            </Button>
          )}
          {onRescheduleOoo &&
            conversation.classification === 'Out of Office' &&
            !conversation.leadOptedOut && (
              <Button
                variant="cyan"
                size="xs"
                onClick={() => onRescheduleOoo(conversation.id)}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Reschedule Post-OOO
              </Button>
            )}
          {onOptOutLead && !conversation.leadOptedOut && (
            <Button
              variant="danger"
              size="xs"
              onClick={() => onOptOutLead(conversation.leadId, 'Opted out from Reply Inbox')}
            >
              <Ban className="h-3.5 w-3.5" />
              Opt-Out
            </Button>
          )}
          <Button
            variant="outline"
            size="xs"
            onClick={() => onToggleRead(conversation.id, !conversation.unread)}
          >
            {conversation.unread ? (
              <>
                <MailCheck className="h-3.5 w-3.5" />
                Mark Read
              </>
            ) : (
              <>
                <MailOpen className="h-3.5 w-3.5" />
                Mark Unread
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => onToggleArchive(conversation.id, !conversation.archived)}
          >
            {conversation.archived ? (
              <>
                <ArchiveRestore className="h-3.5 w-3.5" />
                Restore
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" />
                Archive
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Messages timeline */}
      <div className="max-h-[340px] flex-1 space-y-3 overflow-y-auto p-5">
        {conversation.messages.map((msg) => {
          const isOutbound = msg.direction === 'outbound';
          return (
            <div
              key={msg.id}
              className={`rounded-lg border p-3.5 text-xs ${
                msg.isBounce
                  ? 'mr-6 border-rose-500/35 bg-rose-500/10'
                  : isOutbound
                    ? 'ml-6 border-blue-500/25 bg-blue-950/25'
                    : 'mr-6 border-slate-800 bg-[#0b1120]'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-200">{msg.sender}</span>
                  {msg.isBounce && <Badge tone="danger">Bounce Notification</Badge>}
                </div>
                <span className="text-slate-500">{msg.timestamp}</span>
              </div>
              <p className="leading-relaxed whitespace-pre-wrap text-slate-300">{msg.body}</p>
            </div>
          );
        })}
      </div>

      {/* AI Classification Intelligence & Human-Approval Draft Composer (Never auto-sent) */}
      <div className="space-y-3 border-t border-slate-800 bg-[#0b1120]/60 p-4">
        <div className="space-y-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Gemini Reply Intelligence &amp; Draft (Never Auto-Sent)
            </span>
            {conversation.suggestedReply && (
              <Button
                variant="cyan"
                size="xs"
                onClick={() => setReplyBody(conversation.suggestedReply)}
              >
                Use Draft
              </Button>
            )}
          </div>
          {conversation.aiRationale && (
            <p className="text-[11px] text-slate-300">
              <strong className="text-slate-200">Rationale:</strong> {conversation.aiRationale}
            </p>
          )}
          {conversation.suggestedNextAction && (
            <p className="text-[11px] text-cyan-200">
              <strong>Suggested Next Action:</strong> {conversation.suggestedNextAction}
            </p>
          )}
          {conversation.suggestedReply && (
            <p className="mt-1 rounded border border-slate-800/80 bg-[#080d1a] p-2 leading-relaxed text-slate-300">
              {conversation.suggestedReply}
            </p>
          )}
        </div>

        <form onSubmit={handleSaveNote} className="space-y-2">
          <Textarea
            rows={3}
            placeholder="Write or refine a response draft for operator approval (never auto-sent)..."
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              Replies require explicit approval in Outreach before Gmail sending.
            </span>
            <div className="flex items-center gap-2">
              {onQueueReplyDraft && !conversation.leadOptedOut && (
                <Button
                  type="button"
                  variant="success"
                  size="xs"
                  disabled={
                    queueBusy || (!replyBody.trim() && !conversation.suggestedReply?.trim())
                  }
                  onClick={handleQueueDraft}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {queueBusy ? 'Queuing...' : 'Send to Approval Queue'}
                </Button>
              )}
              <Button type="submit" variant="primary" size="xs" disabled={!replyBody.trim()}>
                <Send className="h-3.5 w-3.5" />
                Save Note
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
