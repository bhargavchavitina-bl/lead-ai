import { useMemo, useState } from 'react';
import { AlertCircle, Building2, Sparkles } from 'lucide-react';
import { ConversationList } from '../components/inbox/ConversationList.jsx';
import { ConversationView } from '../components/inbox/ConversationView.jsx';
import { LeadScoreBadge } from '../components/leads/LeadScoreBadge.jsx';
import { LeadStatusBadge } from '../components/leads/LeadStatusBadge.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

export function InboxPage() {
  const {
    inboxConversations,
    leads,
    campaigns,
    toggleConversationRead,
    toggleConversationArchive,
    sendDemoInboxReply,
  } = useAppState();

  const [search, setSearch] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('all');
  const [viewFilter, setViewFilter] = useState('active');
  const [selectedId, setSelectedId] = useState(inboxConversations[0]?.id || null);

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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reply Inbox"
        description="Inspect simulated inbound replies, intent classifications, conversation timelines, and AI-drafted response suggestions."
        demoLabel="Demo Conversations (No Gmail)"
      />

      <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
        <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
        <span>
          Gmail Not Connected: Conversations and intent classifications shown here are realistic Phase 2 demo threads. Live Gmail sync &amp; reply intelligence connect in Phases 6–7.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Conversation list */}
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

        {/* Selected conversation */}
        <div className="xl:col-span-6">
          <ConversationView
            conversation={selectedConversation}
            onToggleRead={toggleConversationRead}
            onToggleArchive={toggleConversationArchive}
            onSendDemoReply={sendDemoInboxReply}
          />
        </div>

        {/* Lead info panel */}
        <div className="xl:col-span-3">
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-cyan-400" />
                <CardTitle>Lead Information</CardTitle>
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
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1120] p-3">
                    <p className="text-slate-400">
                      Industry: <span className="text-slate-200">{linkedLead.industry}</span>
                    </p>
                    <p className="text-slate-400">
                      Location: <span className="text-slate-200">{linkedLead.city}, {linkedLead.country}</span>
                    </p>
                    <p className="text-slate-400">
                      Campaign: <span className="text-slate-200">{linkedCampaign?.name || 'General'}</span>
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
                <p className="text-slate-500">Select a conversation to view lead context.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
