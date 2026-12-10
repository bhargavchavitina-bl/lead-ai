import { useEffect, useMemo, useState } from 'react';
import { Edit3, Loader2, Play, Sparkles, Target, Trash2, UserPlus } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';

export function CampaignDetails({
  campaign,
  leads = [],
  outreachEmails = [],
  inboxConversations = [],
  onClose,
  onEdit,
  onDelete,
  onAttachLeads,
  onGenerateEmails,
  onRunAutonomous,
}) {
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [attaching, setAttaching] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [runningAuto, setRunningAuto] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    setSelectedLeadIds([]);
    setActionMsg('');
  }, [campaign?.id]);

  const linkedLeads = useMemo(
    () => (campaign ? leads.filter((l) => l.campaignId === campaign.id) : []),
    [campaign, leads]
  );

  const eligibleUnlinkedLeads = useMemo(() => {
    if (!campaign) return [];
    return leads.filter(
      (l) =>
        l.campaignId !== campaign.id &&
        !l.optedOut &&
        l.status !== 'Suppressed' &&
        l.leadScore >= (campaign.leadScoreThreshold ?? 0)
    );
  }, [campaign, leads]);

  if (!campaign) return null;

  const toggleCandidate = (id) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAttach = async () => {
    if (!onAttachLeads || selectedLeadIds.length === 0) return;
    setAttaching(true);
    setActionMsg('');
    try {
      const res = await onAttachLeads(campaign.id, selectedLeadIds);
      setSelectedLeadIds([]);
      setActionMsg(`Attached ${res.attachedCount || 0} qualified lead(s) to this campaign.`);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to attach leads.');
    } finally {
      setAttaching(false);
    }
  };

  const handleGenerate = async () => {
    if (!onGenerateEmails) return;
    setGenerating(true);
    setActionMsg('');
    try {
      const res = await onGenerateEmails(campaign.id, { limit: 10 });
      setActionMsg(
        `Generated ${res.generated?.length || 0} AI email draft(s) pending approval (${res.skipped?.length || 0} skipped).`
      );
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to generate campaign emails.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRunAutonomous = async () => {
    if (!onRunAutonomous) return;
    setRunningAuto(true);
    setActionMsg('');
    try {
      const res = await onRunAutonomous(campaign.id);
      const run = res?.run;
      setActionMsg(
        run
          ? `Autonomous cycle (${run.status}): ${run.completedTasks} completed, ${run.awaitingApprovalTasks} awaiting approval, ${run.skippedTasks} skipped.`
          : 'Autonomous campaign cycle completed.'
      );
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to run autonomous campaign cycle.');
    } finally {
      setRunningAuto(false);
    }
  };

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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-cyan-400" />
            <span className="font-medium text-slate-200">{campaign.outreachGoal}</span>
          </div>
          <Badge tone={campaign.status === 'Active' ? 'success' : 'cyan'}>{campaign.status}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Leads</p>
            <p className="mt-1 text-base font-semibold text-slate-100">{campaign.leadCount}</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Sent / Delivered</p>
            <p className="mt-1 text-base font-semibold text-slate-100">
              {campaign.sentCount} / {campaign.deliveredCount ?? campaign.sentCount}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Pending Approval</p>
            <p className="mt-1 text-base font-semibold text-amber-300">
              {campaign.pendingApprovalCount ?? 0}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
            <p className="text-slate-400">Replies / Interested</p>
            <p className="mt-1 text-base font-semibold text-emerald-300">
              {campaign.replyCount} / {campaign.interestedCount}
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-slate-200">Campaign Overview</p>
            {onGenerateEmails && (
              <Button
                variant="secondary"
                size="xs"
                disabled={generating || linkedLeads.length === 0}
                onClick={handleGenerate}
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                )}
                {generating ? 'Generating AI Drafts...' : 'Generate AI Outreach'}
              </Button>
            )}
            {onRunAutonomous && (
              <Button
                variant="primary"
                size="xs"
                disabled={runningAuto}
                onClick={handleRunAutonomous}
              >
                {runningAuto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {runningAuto ? 'Running Agent...' : 'Run Autonomous Step'}
              </Button>
            )}
          </div>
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
          {actionMsg && (
            <p className="mt-2 rounded border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-200">
              {actionMsg}
            </p>
          )}
        </div>

        {/* Assign Eligible Qualified Leads */}
        {onAttachLeads && (
          <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-slate-200">
                Assign Qualified Leads (Score &ge; {campaign.leadScoreThreshold})
              </p>
              <Button
                variant="primary"
                size="xs"
                disabled={attaching || selectedLeadIds.length === 0}
                onClick={handleAttach}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assign ({selectedLeadIds.length})
              </Button>
            </div>
            {eligibleUnlinkedLeads.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                All eligible non-suppressed leads above threshold are already assigned or in outreach.
              </p>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {eligibleUnlinkedLeads.slice(0, 12).map((l) => (
                  <label
                    key={l.id}
                    className="flex cursor-pointer items-center justify-between rounded border border-slate-800/70 bg-[#0f1629] px-3 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedLeadIds.includes(l.id)}
                        onChange={() => toggleCandidate(l.id)}
                        className="h-3.5 w-3.5 accent-cyan-500"
                      />
                      <span className="text-slate-200">
                        {l.company} · {l.contactName}
                      </span>
                    </div>
                    <Badge tone="cyan">{l.leadScore}/100</Badge>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Linked Leads & Individual Outreach Progress */}
        <div className="space-y-2">
          <p className="font-semibold text-slate-200">
            Linked Leads &amp; Outreach Progress ({linkedLeads.length})
          </p>
          <div className="divide-y divide-slate-800/70 rounded-lg border border-slate-800 bg-[#0b1120]">
            {linkedLeads.length === 0 ? (
              <p className="p-4 text-slate-500">
                No leads attached to this campaign yet. Assign qualified leads above.
              </p>
            ) : (
              linkedLeads.map((l) => {
                const email = outreachEmails.find(
                  (e) => e.leadId === l.id && e.campaignId === campaign.id
                );
                const conv = inboxConversations.find(
                  (c) => c.leadId === l.id && c.campaignId === campaign.id
                );
                return (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <div>
                      <p className="font-medium text-slate-200">{l.company}</p>
                      <p className="text-[11px] text-slate-400">
                        {l.contactName} &middot; {l.contactEmail}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={email?.status === 'Sent' ? 'success' : email?.status === 'Approved' ? 'cyan' : email ? 'warning' : 'neutral'}>
                        {email ? `Email: ${email.status}` : 'No Draft'}
                      </Badge>
                      {conv && <Badge tone="info">{conv.classification}</Badge>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </Drawer>
  );
}
