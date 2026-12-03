import { Edit3, Users } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card, CardContent } from '../ui/Card.jsx';

const CAMPAIGN_TONE = {
  Active: 'success',
  Ready: 'cyan',
  Paused: 'warning',
  Draft: 'neutral',
  Completed: 'info',
};

export function CampaignCard({ campaign, onSelect, onEdit }) {
  return (
    <Card className="transition-colors hover:border-slate-700">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">{campaign.name}</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {campaign.targetIndustry} &middot; {campaign.targetCountry}
            </p>
          </div>
          <Badge tone={CAMPAIGN_TONE[campaign.status] || 'neutral'}>{campaign.status}</Badge>
        </div>

        <p className="line-clamp-2 text-xs text-slate-400">{campaign.description}</p>

        <div className="grid grid-cols-4 gap-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3 text-center">
          <div>
            <p className="text-[10px] text-slate-500">Leads</p>
            <p className="text-sm font-semibold text-slate-100">{campaign.leadCount}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Sent</p>
            <p className="text-sm font-semibold text-slate-100">{campaign.sentCount}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Replies</p>
            <p className="text-sm font-semibold text-slate-100">{campaign.replyCount}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500">Interested</p>
            <p className="text-sm font-semibold text-emerald-300">{campaign.interestedCount}</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Users className="h-3.5 w-3.5 text-cyan-400" />
            Size: {campaign.companySize}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="xs" onClick={() => onEdit(campaign)}>
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button variant="secondary" size="xs" onClick={() => onSelect(campaign)}>
              Details
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
