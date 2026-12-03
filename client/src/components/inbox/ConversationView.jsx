import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, MailCheck, MailOpen, Send, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Textarea } from '../ui/Input.jsx';
import { ReplyClassificationBadge } from './ReplyClassificationBadge.jsx';

export function ConversationView({
  conversation,
  onToggleRead,
  onToggleArchive,
  onSendDemoReply,
}) {
  const [replyBody, setReplyBody] = useState('');

  useEffect(() => {
    setReplyBody('');
  }, [conversation?.id]);

  if (!conversation) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center rounded-lg border border-slate-800 bg-[#0f1629] p-8 text-xs text-slate-400">
        Select a demo conversation to view timeline and suggested reply.
      </div>
    );
  }

  const handleSend = (e) => {
    e.preventDefault();
    if (!replyBody.trim()) return;
    onSendDemoReply(conversation.id, replyBody.trim());
    setReplyBody('');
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
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {conversation.contactName} ({conversation.contactEmail}) &middot; {conversation.company}
          </p>
        </div>

        <div className="flex items-center gap-2">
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
      <div className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[360px]">
        {conversation.messages.map((msg) => {
          const isOutbound = msg.direction === 'outbound';
          return (
            <div
              key={msg.id}
              className={`rounded-lg border p-3.5 text-xs ${
                isOutbound
                  ? 'ml-6 border-blue-500/25 bg-blue-950/25'
                  : 'mr-6 border-slate-800 bg-[#0b1120]'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-200">{msg.sender}</span>
                <span className="text-slate-500">{msg.timestamp}</span>
              </div>
              <p className="leading-relaxed whitespace-pre-wrap text-slate-300">{msg.body}</p>
            </div>
          );
        })}
      </div>

      {/* AI Suggested Response + Demo Reply Composer */}
      <div className="space-y-3 border-t border-slate-800 bg-[#0b1120]/60 p-4">
        <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Simulated AI Suggested Response
            </span>
            <Button
              variant="cyan"
              size="xs"
              onClick={() => setReplyBody(conversation.suggestedReply)}
            >
              Use Suggestion
            </Button>
          </div>
          <p className="mt-1.5 leading-relaxed text-slate-300">{conversation.suggestedReply}</p>
        </div>

        <form onSubmit={handleSend} className="space-y-2">
          <Textarea
            rows={3}
            placeholder="Write a demo reply (stored locally; Gmail not connected)..."
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500">
              Demo thread only &mdash; Gmail integration starts in Phase 6/7.
            </span>
            <Button type="submit" variant="primary" size="xs" disabled={!replyBody.trim()}>
              <Send className="h-3.5 w-3.5" />
              Save Demo Reply
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
