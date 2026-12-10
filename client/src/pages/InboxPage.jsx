import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConversationList } from '../components/inbox/ConversationList.jsx';
import { ConversationView } from '../components/inbox/ConversationView.jsx';
import { LeadScoreBadge } from '../components/leads/LeadScoreBadge.jsx';
import { LeadStatusBadge } from '../components/leads/LeadStatusBadge.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Input, Textarea } from '../components/ui/Input.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { getGmailStatusMeta } from '../utils/gmailStatus.js';

export function InboxPage({ embedded = false }) {
  const {
    inboxConversations,
    leads,
    campaigns,
    gmailStatus,
    toggleConversationRead,
    toggleConversationArchive,
    sendDemoInboxReply,
    ingestInboxReply,
    reclassifyConversation,
    syncGmailReplies,
    draftReplyFromConversation,
    rescheduleOooFollowUp,
    optOutLead,
    notify,
  } = useAppState();

  const [search, setSearch] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('all');
  const [viewFilter, setViewFilter] = useState('active');
  const [selectedId, setSelectedId] = useState(inboxConversations[0]?.id || null);
  const [syncing, setSyncing] = useState(false);

  const [ingestOpen, setIngestOpen] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [ingestError, setIngestError] = useState('');
  const [ingestForm, setIngestForm] = useState({
    leadId: '',
    subject: 'Re: Exploring workflow automation',
    body: '',
  });

  const gmailMeta = getGmailStatusMeta(gmailStatus);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inboxConversations.filter((conv) => {
      if (viewFilter === 'active' && conv.archived) return false;
      if (viewFilter === 'unread' && (!conv.unread || conv.archived)) return false;
      if (viewFilter === 'archived' && !conv.archived) return false;
      if (classificationFilter !== 'all' && conv.classification !== classificationFilter) return false;
      if (q) {
        const hay = `${conv.contactName} ${conv.company} ${conv.subject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inboxConversations, viewFilter, classificationFilter, search]);

  const selectedConversation =
    filtered.find((c) => c.id === selectedId) || filtered[0] || null;

  const linkedLead = selectedConversation
    ? leads.find((l) => l.id === selectedConversation.leadId)
    : null;
  const linkedCampaign = selectedConversation
    ? campaigns.find((c) => c.id === selectedConversation.campaignId)
    : null;

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncGmailReplies();
    } catch (err) {
      notify('Gmail Sync Unavailable', err.message, 'warning');
    } finally {
      setSyncing(false);
    }
  };

  const handleIngest = async (e) => {
    e.preventDefault();
    const targetLeadId = ingestForm.leadId || leads[0]?.id;
    if (!targetLeadId || !ingestForm.body.trim()) {
      setIngestError('Lead and inbound message body are required.');
      return;
    }
    setIngestError('');
    setIngesting(true);
    try {
      const res = await ingestInboxReply({
        leadId: targetLeadId,
        subject: ingestForm.subject.trim() || 'Inbound Prospect Reply',
        body: ingestForm.body.trim(),
        runAiClassification: true,
      });
      if (res.conversation?.id) setSelectedId(res.conversation.id);
      setIngestForm({ leadId: '', subject: 'Re: Exploring workflow automation', body: '' });
      setIngestOpen(false);
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : 'Unable to classify inbound reply.');
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title="AI Reply Intelligence Inbox"
          description="Sync inbound Gmail threads automatically or on-demand, run Gemini intent classification, cancel pending follow-ups on responses, and review AI-suggested next actions."
          demoLabel={
            gmailStatus.connected
              ? `Gmail ${gmailMeta.label} (${gmailStatus.email})`
              : `Gmail: ${gmailMeta.label}`
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                disabled={syncing || !gmailStatus.connected}
                onClick={handleSync}
                title={
                  gmailStatus.connected
                    ? 'Fetch and classify new replies from Gmail'
                    : 'Connect Gmail in Settings to enable live Gmail thread sync'
                }
              >
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                ) : (
                  <RefreshCw className="h-4 w-4 text-cyan-400" />
                )}
                {syncing ? 'Syncing Gmail...' : 'Sync Gmail Replies'}
              </Button>
              <Button
                variant="primary"
                disabled={leads.length === 0}
                onClick={() => {
                  setIngestForm((p) => ({ ...p, leadId: leads[0]?.id || '' }));
                  setIngestError('');
                  setIngestOpen(true);
                }}
              >
                <MessageSquarePlus className="h-4 w-4" />
                Log &amp; Classify Reply
              </Button>
            </div>
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#0f1629] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-100">Incoming Replies &amp; Gemini Classification</p>
            <p className="text-xs text-slate-400">
              Synchronize Gmail threads, inspect 6-class Gemini intent classification, and review reply drafts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="xs"
              disabled={syncing || !gmailStatus.connected}
              onClick={handleSync}
            >
              {syncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              )}
              {syncing ? 'Syncing Gmail...' : 'Sync Gmail Replies'}
            </Button>
            <Button
              variant="primary"
              size="xs"
              disabled={leads.length === 0}
              onClick={() => {
                setIngestForm((p) => ({ ...p, leadId: leads[0]?.id || '' }));
                setIngestError('');
                setIngestOpen(true);
              }}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Log &amp; Classify Reply
            </Button>
          </div>
        </div>
      )}

      {!gmailStatus.connected && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Gmail OAuth {gmailMeta.label}: {gmailMeta.summary}{' '}
              {gmailStatus.lastError ? `(${gmailStatus.lastError}) ` : ''}
              You can still test live Gemini classification on inbound replies via &ldquo;Log &amp; Classify Reply&rdquo;.
            </span>
          </div>
          <Link to="/settings?section=email" className="font-medium text-amber-300 underline">
            Gmail Settings
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-3">
          <ConversationList
            conversations={filtered}
            selectedId={selectedConversation?.id}
            onSelect={(conv) => {
              setSelectedId(conv.id);
              if (conv.unread) toggleConversationRead(conv.id, false);
            }}
            search={search}
            onSearchChange={setSearch}
            classificationFilter={classificationFilter}
            onClassificationChange={setClassificationFilter}
            viewFilter={viewFilter}
            onViewFilterChange={setViewFilter}
          />
        </div>

        <div className="xl:col-span-6">
          <ConversationView
            conversation={selectedConversation}
            onToggleRead={toggleConversationRead}
            onToggleArchive={toggleConversationArchive}
            onReclassify={async (id) => {
              try {
                await reclassifyConversation(id);
              } catch (err) {
                notify('Classification Failed', err.message, 'warning');
              }
            }}
            onOptOutLead={optOutLead}
            onQueueReplyDraft={async (id, payload) => {
              try {
                await draftReplyFromConversation(id, payload);
              } catch (err) {
                notify('Draft Queue Failed', err.message, 'warning');
              }
            }}
            onRescheduleOoo={async (id) => {
              try {
                await rescheduleOooFollowUp(id);
              } catch (err) {
                notify('Reschedule Failed', err.message, 'warning');
              }
            }}
            onSendDemoReply={sendDemoInboxReply}
          />
        </div>

        <div className="xl:col-span-3">
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-cyan-400" />
                <CardTitle>Lead Context</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {linkedLead ? (
                <>
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{linkedLead.company}</p>
                    <p className="text-slate-400">
                      {linkedLead.contactName} &middot; {linkedLead.contactRole}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <LeadScoreBadge score={linkedLead.leadScore} />
                    <LeadStatusBadge status={linkedLead.status} />
                    {linkedLead.optedOut && <Badge tone="danger">Opted Out</Badge>}
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1120] p-3">
                    <p className="text-slate-400">
                      Industry: <span className="text-slate-200">{linkedLead.industry}</span>
                    </p>
                    <p className="text-slate-400">
                      Location:{' '}
                      <span className="text-slate-200">
                        {linkedLead.city}, {linkedLead.country}
                      </span>
                    </p>
                    <p className="text-slate-400">
                      Campaign:{' '}
                      <span className="text-slate-200">{linkedCampaign?.name || 'General'}</span>
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-300">Key Pain Points</p>
                    <ul className="list-disc space-y-1 pl-4 text-slate-400">
                      {linkedLead.painPoints.map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/10 p-3">
                    <p className="flex items-center gap-1.5 font-medium text-cyan-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Opportunity
                    </p>
                    <p className="mt-1 text-slate-300">{linkedLead.aiOpportunity}</p>
                  </div>
                </>
              ) : (
                <p className="text-slate-500">Select a conversation to inspect lead intelligence.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Log & Classify Inbound Reply Modal */}
      <Modal
        isOpen={ingestOpen}
        onClose={() => setIngestOpen(false)}
        title="Log & Classify Inbound Prospect Reply"
        subtitle="Classifies intent with Gemini, auto-cancels pending follow-ups, and handles opt-outs cleanly"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIngestOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="ingest-reply-form" disabled={ingesting}>
              {ingesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {ingesting ? 'Classifying...' : 'Classify Reply'}
            </Button>
          </>
        }
      >
        <form id="ingest-reply-form" onSubmit={handleIngest} className="space-y-4">
          <Select
            label="Prospect Lead"
            value={ingestForm.leadId || leads[0]?.id || ''}
            onChange={(e) => setIngestForm((p) => ({ ...p, leadId: e.target.value }))}
            options={leads.map((l) => ({
              value: l.id,
              label: `${l.contactName} (${l.company})`,
            }))}
          />
          <Input
            label="Email Subject"
            value={ingestForm.subject}
            onChange={(e) => setIngestForm((p) => ({ ...p, subject: e.target.value }))}
          />
          <Textarea
            label="Inbound Email Text"
            rows={4}
            placeholder="Paste an inbound prospect email reply (e.g., meeting request, pricing question, OOO, or unsubscribe)..."
            value={ingestForm.body}
            onChange={(e) => setIngestForm((p) => ({ ...p, body: e.target.value }))}
          />
          {ingestError && <p className="text-xs text-rose-400">{ingestError}</p>}
        </form>
      </Modal>
    </div>
  );
}
