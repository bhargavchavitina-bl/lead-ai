import { useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Search } from 'lucide-react';
import { CampaignCard } from '../components/campaigns/CampaignCard.jsx';
import { CampaignDetails } from '../components/campaigns/CampaignDetails.jsx';
import { CampaignForm } from '../components/campaigns/CampaignForm.jsx';
import { CampaignTable } from '../components/campaigns/CampaignTable.jsx';
import { Button } from '../components/ui/Button.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { CAMPAIGN_STATUSES } from '../utils/constants.js';

export function CampaignsPage({ embedded = false }) {
  const {
    campaigns,
    leads,
    outreachEmails,
    inboxConversations,
    createCampaign,
    updateCampaign,
    deleteCampaign,
    attachCampaignLeads,
    generateCampaignEmails,
    triggerAgentRun,
  } = useAppState();

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState(null);

  const enrichedCampaigns = useMemo(() => {
    return campaigns.map((camp) => {
      const campLeads = leads.filter((l) => l.campaignId === camp.id);
      const sentCount = outreachEmails.filter(
        (e) => e.campaignId === camp.id && e.status === 'Sent'
      ).length;
      const campReplies = inboxConversations.filter((c) => c.campaignId === camp.id);
      const interestedCount = campReplies.filter((c) =>
        ['Interested', 'Meeting Request', 'Pricing Inquiry'].includes(c.classification)
      ).length;
      const replyRate = sentCount > 0 ? Math.round((campReplies.length / sentCount) * 100) : 0;

      return {
        ...camp,
        leadCount: campLeads.length,
        sentCount,
        replyCount: campReplies.length,
        interestedCount,
        replyRate,
      };
    });
  }, [campaigns, leads, outreachEmails, inboxConversations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCampaigns.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.targetIndustry} ${c.targetCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedCampaigns, statusFilter, search]);

  const selectedCampaign =
    enrichedCampaigns.find((c) => c.id === selectedCampaignId) || null;

  const handleSaveForm = (payload) => {
    if (editingCampaign) {
      updateCampaign(editingCampaign.id, payload);
    } else {
      createCampaign(payload);
    }
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <PageHeader
          title="Campaigns"
          description="Manage target audiences, assign qualified leads, generate personalized AI sequences, and monitor outreach conversion metrics."
          demoLabel={`${campaigns.length} Campaigns`}
          actions={
            <Button
              variant="primary"
              onClick={() => {
                setEditingCampaign(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Campaign
            </Button>
          }
        />
      )}

      {/* Filter & View toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#0f1629] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...CAMPAIGN_STATUSES].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab
                  ? 'bg-blue-600/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {embedded && (
            <Button
              variant="primary"
              size="xs"
              onClick={() => {
                setEditingCampaign(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Campaign
            </Button>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search campaigns..."
              className="w-48 rounded-lg border border-slate-800 bg-[#0b1120] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0b1120] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`rounded-md p-1.5 ${viewMode === 'table' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'}`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card view"
              className={`rounded-md p-1.5 ${viewMode === 'cards' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'table' ? (
        <CampaignTable
          campaigns={filtered}
          onSelectCampaign={(c) => setSelectedCampaignId(c.id)}
          onEditCampaign={(c) => {
            setEditingCampaign(c);
            setFormOpen(true);
          }}
          onStatusChange={(id, nextStatus) => updateCampaign(id, { status: nextStatus })}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => (
            <CampaignCard
              key={c.id}
              campaign={c}
              onSelect={(item) => setSelectedCampaignId(item.id)}
              onEdit={(item) => {
                setEditingCampaign(item);
                setFormOpen(true);
              }}
            />
          ))}
        </div>
      )}

      <CampaignForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        initialData={editingCampaign}
        onSubmit={handleSaveForm}
      />

      <CampaignDetails
        campaign={selectedCampaign}
        leads={leads}
        outreachEmails={outreachEmails}
        inboxConversations={inboxConversations}
        onClose={() => setSelectedCampaignId(null)}
        onEdit={(c) => {
          setEditingCampaign(c);
          setFormOpen(true);
        }}
        onDelete={deleteCampaign}
        onAttachLeads={attachCampaignLeads}
        onGenerateEmails={generateCampaignEmails}
        onRunAutonomous={(campaignId) => triggerAgentRun({ campaignId, maxTasks: 8 })}
      />
    </div>
  );
}
