import { Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card.jsx';

const CAMPAIGN_TONE = {
  Active: 'success',
  Ready: 'cyan',
  Paused: 'warning',
  Draft: 'neutral',
  Completed: 'info',
};

export function CampaignSummary({ campaigns = [], leads = [], outreachEmails = [], inboxConversations = [] }) {
  const rows = campaigns.slice(0, 4).map((camp) => {
    const campLeads = leads.filter((l) => l.campaignId === camp.id);
    const campSent = outreachEmails.filter(
      (e) => e.campaignId === camp.id && e.status === 'Sent'
    ).length;
    const campReplies = inboxConversations.filter((c) => c.campaignId === camp.id);
    const interested = campReplies.filter((c) =>
      ['Interested', 'Meeting Request', 'Pricing Inquiry'].includes(c.classification)
    ).length;
    const replyPct = campSent > 0 ? Math.round((campReplies.length / campSent) * 100) : 0;

    return {
      ...camp,
      leadCount: campLeads.length,
      sentCount: campSent,
      replyCount: campReplies.length,
      interestedCount: interested,
      replyPct,
    };
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-blue-400" />
          <CardTitle>Top Campaigns</CardTitle>
        </div>
        <Link to="/outreach?tab=campaigns" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
          Manage &rarr;
        </Link>
      </CardHeader>

      <CardContent className="overflow-x-auto p-0">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800/80 text-[11px] text-slate-400">
            <tr>
              <th className="px-5 py-2.5 font-medium">Campaign</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium text-right">Leads</th>
              <th className="px-3 py-2.5 font-medium text-right">Replies</th>
              <th className="px-5 py-2.5 font-medium text-right">Interested</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-800/30">
                <td className="px-5 py-3">
                  <p className="font-medium text-slate-200">{row.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {row.targetIndustry} &middot; {row.targetCountry}
                  </p>
                </td>
                <td className="px-3 py-3">
                  <Badge tone={CAMPAIGN_TONE[row.status] || 'neutral'}>{row.status}</Badge>
                </td>
                <td className="px-3 py-3 text-right text-slate-300">{row.leadCount}</td>
                <td className="px-3 py-3 text-right text-slate-300">
                  {row.replyCount} ({row.replyPct}%)
                </td>
                <td className="px-5 py-3 text-right font-medium text-emerald-300">
                  {row.interestedCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
