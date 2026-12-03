import { Edit3, Target, Trash2 } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';

export function CampaignDetails({ campaign, leads = [], onClose, onEdit, onDelete }) {
  if (!campaign) return null;

  const linkedLeads = leads.filter((l) => l.campaignId === campaign.id);

  return (
    <Drawer
      isOpen={Boolean(campaign)}
      onClose={onClose}
      title={campaign.name}
      subtitle={`${campaign.targetIndustry} · ${campaign.targetCountry} · Created ${campaign.createdAt}`}
      footer={
        <>
          {onDelete && (
            <Button
              variant="danger"
              onClick={() => {
                onDelete(campaign.id);
                onClose();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => {
              onClose();
              onEdit(campaign);
            }}
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Campaign
          </Button>
        </>
      }
    >
      <div className="space-y-6 text-xs">
        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-cyan-400" />
            <span className="font-medium text-slate-200">{campaign.outreachGoal}</span>
          </div>
          <Badge tone="cyan">{campaign.status}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Leads</p>
            <p className="mt-1 text-base font-semibold text-slate-100">{campaign.leadCount}</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Sent (Demo)</p>
            <p className="mt-1 text-base font-semibold text-slate-100">{campaign.sentCount}</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Replies</p>
            <p className="mt-1 text-base font-semibold text-slate-100">{campaign.replyCount}</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Interested</p>
            <p className="mt-1 text-base font-semibold text-emerald-300">{campaign.interestedCount}</p>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <p className="font-semibold text-slate-200">Campaign Overview</p>
          <p className="leading-relaxed text-slate-400">{campaign.description}</p>
          <div className="grid grid-cols-2 gap-2 pt-2 text-slate-300">
            <span>Size: {campaign.companySize}</span>
            <span>Score Threshold: {campaign.leadScoreThreshold}+</span>
            <span>Daily Limit: {campaign.dailyEmailLimit} emails</span>
            <span>Tone: {campaign.emailTone}</span>
            <span>
              Follow-ups: {campaign.followUpCount} steps (every {campaign.followUpDelayDays}d)
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-semibold text-slate-200">Linked Leads ({linkedLeads.length})</p>
          <div className="divide-y divide-slate-800/70 rounded-lg border border-slate-800 bg-[#0b1120]">
            {linkedLeads.length === 0 ? (
              <p className="p-4 text-slate-500">No leads attached to this demo campaign yet.</p>
            ) : (
              linkedLeads.map((l) => (
                <div key={l.id} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <p className="font-medium text-slate-200">{l.company}</p>
                    <p className="text-[11px] text-slate-400">{l.contactName}</p>
                  </div>
                  <Badge tone="info">{l.status}</Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Drawer>
  );
}
