import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  Globe,
  HelpCircle,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';
import { LeadScoreBadge } from '../leads/LeadScoreBadge.jsx';

const CONFIDENCE_TONE = {
  HIGH: 'success',
  MEDIUM: 'warning',
  LOW: 'danger',
};

function ProgressMeter({ score, barClass = 'bg-cyan-400' }) {
  const safe = Math.min(100, Math.max(0, Number(score) || 0));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
      <div className={`h-full rounded-full transition-all ${barClass}`} style={{ width: `${safe}%` }} />
    </div>
  );
}

export function DiscoveredProspectDrawer({
  prospect,
  campaigns = [],
  onClose,
  onSave,
  onDismiss,
}) {
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!prospect) return;
    setContactName(prospect.contactName || '');
    setContactRole(prospect.contactRole || '');
    setContactEmail(prospect.contactEmail || '');
    setCampaignId('');
    setNotes('');
    setSaveError('');
  }, [prospect]);

  if (!prospect) return null;

  const isSaved = prospect.status === 'SAVED' || Boolean(prospect.savedLeadId);
  const isDismissed = prospect.status === 'DISMISSED';
  const duplicateExists = Boolean(prospect.workspaceDuplicate?.exists);
  const verifiedFacts = Array.isArray(prospect.verifiedFacts) ? prospect.verifiedFacts : [];
  const unknowns = Array.isArray(prospect.unknownInformation) ? prospect.unknownInformation : [];
  const businessNeeds = Array.isArray(prospect.potentialBusinessNeeds)
    ? prospect.potentialBusinessNeeds
    : [];
  const sources = Array.isArray(prospect.sources) ? prospect.sources : [];

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError('');
    setSaving(true);
    try {
      await onSave(prospect.id, {
        contactName: contactName.trim() || null,
        contactRole: contactRole.trim() || null,
        contactEmail: contactEmail.trim() || null,
        campaignId: campaignId || null,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save prospect to workspace.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      isOpen={Boolean(prospect)}
      onClose={onClose}
      title={prospect.companyName}
      subtitle={`${prospect.industry || 'B2B'} · ${prospect.location || 'Location unverified'} · ${prospect.companySize || 'Size unknown'}`}
      footer={
        !isSaved && !isDismissed && onDismiss ? (
          <Button variant="ghost" onClick={() => onDismiss(prospect.id)}>
            <XCircle className="h-3.5 w-3.5 text-slate-400" />
            Dismiss Prospect
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        {/* Top Qualification Summary Bar */}
        <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <LeadScoreBadge score={prospect.qualificationScore} />
              <Badge tone={prospect.qualificationStatus === 'QUALIFIED' ? 'success' : 'warning'}>
                {prospect.qualificationStatus}
              </Badge>
              <Badge tone={CONFIDENCE_TONE[prospect.confidenceLevel] || 'neutral'}>
                {prospect.confidenceLevel} Confidence ({prospect.confidenceScore}/100)
              </Badge>
            </div>
            {prospect.website && (
              <a
                href={prospect.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                {prospect.normalizedDomain || prospect.website}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {duplicateExists && (
            <div className="flex items-start gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                {isSaved
                  ? 'Saved in your Leads pipeline.'
                  : prospect.workspaceDuplicate?.reason || 'Matching company or lead already exists in workspace.'}
              </span>
            </div>
          )}
        </div>

        {/* Verified Public Information (Clearly Separated from AI Assessment) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-emerald-300 uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Verified Public Information
            </h3>
            <Badge tone="success">Source-Grounded</Badge>
          </div>
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <p className="leading-relaxed text-slate-200">
              {prospect.verifiedSummary || 'No factual summary recorded.'}
            </p>

            {verifiedFacts.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
                <p className="font-medium text-slate-300">Verified Facts ({verifiedFacts.length})</p>
                <ul className="space-y-1.5">
                  {verifiedFacts.map((item, idx) => (
                    <li key={idx} className="text-slate-300">
                      <span>{item.fact}</span>{' '}
                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] text-cyan-300 hover:underline"
                        >
                          [{item.sourceTitle || 'Source'}]
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {prospect.contactEmail && (
              <div className="border-t border-slate-800/80 pt-2.5">
                <span className="text-slate-400">Published Site Email: </span>
                <span className="font-medium text-cyan-300">{prospect.contactEmail}</span>
              </div>
            )}

            {unknowns.length > 0 && (
              <div className="space-y-1 border-t border-slate-800/80 pt-2.5">
                <p className="flex items-center gap-1 font-medium text-amber-300">
                  <HelpCircle className="h-3.5 w-3.5" />
                  Unverified / Missing Information
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-400">
                  {unknowns.map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* AI Qualification Assessment (Clearly Marked as AI Analysis) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              AI Qualification Assessment
            </h3>
            <Badge tone="info">Gemini Analysis</Badge>
          </div>
          <div className="space-y-4 rounded-lg border border-cyan-500/20 bg-[#0b1120] p-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-md border border-slate-800 bg-[#080d1a] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Industry Relevance</span>
                  <span className="font-semibold text-slate-100">{prospect.industryRelevanceScore}/100</span>
                </div>
                <ProgressMeter score={prospect.industryRelevanceScore} barClass="bg-blue-400" />
                <p className="text-[11px] text-slate-400">{prospect.industryRelevanceReason}</p>
              </div>
              <div className="space-y-1.5 rounded-md border border-slate-800 bg-[#080d1a] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Company Fit</span>
                  <span className="font-semibold text-slate-100">{prospect.companyFitScore}/100</span>
                </div>
                <ProgressMeter score={prospect.companyFitScore} barClass="bg-emerald-400" />
                <p className="text-[11px] text-slate-400">{prospect.companyFitReason}</p>
              </div>
            </div>

            <div>
              <p className="font-semibold text-slate-200">Reason for Qualification</p>
              <p className="mt-1 leading-relaxed text-slate-300">{prospect.qualificationReason}</p>
            </div>

            {businessNeeds.length > 0 && (
              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <p className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                  Potential Business Needs (AI Hypotheses)
                </p>
                <div className="space-y-2">
                  {businessNeeds.map((need, idx) => (
                    <div key={idx} className="rounded border border-slate-800 bg-[#080d1a] p-2.5">
                      <p className="font-medium text-cyan-300">{need.category}</p>
                      <p className="mt-0.5 text-slate-200">{need.need}</p>
                      <p className="mt-1 text-[11px] text-slate-400">Evidence: {need.evidence}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-md border border-cyan-500/25 bg-cyan-500/10 p-3">
              <p className="font-semibold text-cyan-300">Recommended Next Action</p>
              <p className="mt-1 text-slate-200">{prospect.recommendedNextAction}</p>
            </div>
          </div>
        </section>

        {/* Cited Public Sources */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Cited Public Sources ({sources.length})
          </h3>
          <div className="space-y-1.5">
            {sources.map((src, idx) => (
              <a
                key={idx}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0b1120] px-3 py-2 text-xs text-cyan-300 hover:border-slate-700"
              >
                <span className="truncate">{src.title || src.url}</span>
                <Badge tone="neutral">{src.sourceType === 'WEB_SEARCH' ? 'Web Search' : 'Official Site'}</Badge>
              </a>
            ))}
          </div>
        </section>

        {/* Save to Workspace Form */}
        {!isSaved && (
          <section className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
            <p className="text-xs font-semibold text-slate-100">Save Prospect to Workspace Leads</p>
            <p className="text-[11px] text-slate-400">
              Contacts are never fabricated. Add optional verified contact details below or save at the company buying-team level.
            </p>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Contact Name (Optional)"
                  placeholder="Leave blank for Buying Team"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
                <Input
                  label="Role / Title (Optional)"
                  placeholder="e.g., VP Operations"
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                />
                <Input
                  label="Contact Email (Optional)"
                  type="email"
                  placeholder="Verified email if known"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
                <Select
                  label="Assign Campaign (Optional)"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  options={[
                    { value: '', label: 'Unassigned' },
                    ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>
              <Input
                label="Notes (Optional)"
                placeholder="Initial workspace note..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              {saveError && (
                <div className="flex items-start gap-1.5 rounded border border-rose-500/35 bg-rose-950/30 p-2.5 text-xs text-rose-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}
              <Button
                type="submit"
                variant="primary"
                disabled={saving || duplicateExists}
                className="w-full"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                {saving
                  ? 'Saving to Workspace...'
                  : duplicateExists
                    ? 'Already in Workspace'
                    : 'Save to Workspace Leads'}
              </Button>
            </form>
          </section>
        )}
      </div>
    </Drawer>
  );
}
