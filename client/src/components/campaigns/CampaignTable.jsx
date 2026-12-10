import { Edit3, Eye } from 'lucide-react';
import { CAMPAIGN_STATUSES } from '../../utils/constants.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';

const CAMPAIGN_TONE = {
  Active: 'success',
  'Pending Approval': 'warning',
  Ready: 'cyan',
  Paused: 'warning',
  Draft: 'neutral',
  Completed: 'info',
};

export function CampaignTable({
  campaigns = [],
  onSelectCampaign,
  onEditCampaign,
  onStatusChange,
}) {
  if (campaigns.length === 0) {
    return (
      <EmptyState
        title="No campaigns match this filter"
        description="Switch status filters or create a new demo outreach campaign."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800/90 bg-[#0f1629]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0b1120] text-[11px] font-medium text-slate-400">
            <tr>
              <th className="px-4 py-3">Campaign Name</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Target Audience</th>
              <th className="px-3 py-3 text-right">Leads</th>
              <th className="px-3 py-3 text-right">Emails Sent</th>
              <th className="px-3 py-3 text-right">Replies</th>
              <th className="px-3 py-3 text-right">Interested</th>
              <th className="px-3 py-3">Performance</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {campaigns.map((c) => (
              <tr
                key={c.id}
                onClick={() => onSelectCampaign(c)}
                className="cursor-pointer transition-colors hover:bg-slate-800/40"
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-100">{c.name}</p>
                  <p className="text-[11px] text-slate-500">Threshold {c.leadScoreThreshold}+ &middot; Limit {c.dailyEmailLimit}/day</p>
                </td>
                <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                  <select
                    aria-label={`Change status for ${c.name}`}
                    value={c.status}
                    onChange={(e) => onStatusChange(c.id, e.target.value)}
                    className="rounded-md border border-slate-700 bg-[#0b1120] px-2 py-1 text-xs text-slate-200 focus:border-cyan-500/50 focus:outline-none"
                  >
                    {CAMPAIGN_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-[#0f1629]">
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-3 text-slate-300">
                  <p>{c.targetIndustry}</p>
                  <p className="text-[11px] text-slate-500">{c.targetCountry} &middot; {c.companySize}</p>
                </td>
                <td className="px-3 py-3 text-right text-slate-200">{c.leadCount}</td>
                <td className="px-3 py-3 text-right text-slate-200">{c.sentCount}</td>
                <td className="px-3 py-3 text-right text-slate-200">{c.replyCount}</td>
                <td className="px-3 py-3 text-right font-medium text-emerald-300">{c.interestedCount}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-cyan-400"
                        style={{ width: `${Math.min(100, c.replyRate)}%` }}
                      />
                    </div>
                    <Badge tone={CAMPAIGN_TONE[c.status] || 'neutral'}>{c.replyRate}%</Badge>
                  </div>
                </td>
                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => onSelectCampaign(c)}
                      title="View details"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => onEditCampaign(c)}
                      title="Edit campaign"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
