import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Compass,
  ExternalLink,
  History,
  Loader2,
  Sparkles,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DiscoveredProspectDrawer } from '../components/discovery/DiscoveredProspectDrawer.jsx';
import { LeadScoreBadge } from '../components/leads/LeadScoreBadge.jsx';
import { IcpConfigModal } from '../components/research/IcpConfigModal.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Input } from '../components/ui/Input.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

const JOB_STATUS_META = {
  PENDING: { label: 'Pending', tone: 'neutral' },
  SEARCHING: { label: 'Searching Websites', tone: 'info' },
  QUALIFYING: { label: 'AI Qualifying', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
};

const CONFIDENCE_TONE = {
  HIGH: 'success',
  MEDIUM: 'warning',
  LOW: 'danger',
};

export function DiscoveryPage({ embedded = false }) {
  const {
    icpProfile,
    campaigns,
    discoveryJobs,
    activeDiscoveryJob,
    startDiscoveryJob,
    loadDiscoveryJob,
    saveDiscoveredProspect,
    dismissDiscoveredProspect,
    deleteDiscoveryJobById,
    updateIcpProfile,
    notify,
  } = useAppState();

  const [industry, setIndustry] = useState('B2B Developer Tools');
  const [location, setLocation] = useState('United States');
  const [companySize, setCompanySize] = useState('50-200 employees');
  const [keywords, setKeywords] = useState('');
  const [targetUrlsText, setTargetUrlsText] = useState('');
  const [maxResults, setMaxResults] = useState('3');
  const [starting, setStarting] = useState(false);
  const [formError, setFormError] = useState('');
  const [icpModalOpen, setIcpModalOpen] = useState(false);
  const [selectedProspectId, setSelectedProspectId] = useState(null);
  const [savingProspectId, setSavingProspectId] = useState(null);

  // Auto-load the latest discovery job if none is selected yet.
  useEffect(() => {
    if (!activeDiscoveryJob && discoveryJobs.length > 0) {
      loadDiscoveryJob(discoveryJobs[0].id).catch(() => {});
    }
  }, [activeDiscoveryJob, discoveryJobs, loadDiscoveryJob]);

  const prospects = activeDiscoveryJob?.prospects || [];
  const selectedProspect = prospects.find((p) => p.id === selectedProspectId) || null;
  const isJobRunning =
    starting || ['PENDING', 'SEARCHING', 'QUALIFYING'].includes(activeDiscoveryJob?.status);
  const jobMeta = JOB_STATUS_META[activeDiscoveryJob?.status] || JOB_STATUS_META.PENDING;

  const handleStartDiscovery = async (e) => {
    e.preventDefault();
    if (industry.trim().length < 2) {
      setFormError('Please enter a target industry or business niche.');
      return;
    }
    setFormError('');
    setStarting(true);
    try {
      const targetUrls = targetUrlsText
        .split(/[\n,]+/)
        .map((u) => u.trim())
        .filter(Boolean);
      await startDiscoveryJob({
        industry: industry.trim(),
        location: location.trim() || null,
        companySize: companySize.trim() || null,
        keywords: keywords.trim() || null,
        targetUrls,
        maxResults: Number(maxResults) || 3,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to start lead discovery job.');
    } finally {
      setStarting(false);
    }
  };

  const handleQuickSave = async (prospect) => {
    setSavingProspectId(prospect.id);
    try {
      await saveDiscoveredProspect(prospect.id, {});
    } catch (err) {
      notify('Save Failed', err instanceof Error ? err.message : 'Unable to save prospect.', 'warning');
    } finally {
      setSavingProspectId(null);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title="Autonomous Lead Discovery"
          description="Discover real B2B companies from verified public websites, qualify them against your ICP with Gemini AI, and save vetted prospects without duplicates."
          demoLabel={`${discoveryJobs.length} Discovery Run(s)`}
          actions={
            <Button variant="secondary" onClick={() => setIcpModalOpen(true)}>
              <Target className="h-3.5 w-3.5 text-cyan-400" />
              Configure ICP
            </Button>
          }
        />
      )}

      {/* Search Criteria Card */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-cyan-400" />
              Discovery Search Criteria
            </CardTitle>
            <CardDescription>
              Every discovered company is verified via live SSRF-safe HTTP fetching before Gemini ICP qualification.
            </CardDescription>
          </div>
          {icpProfile && <Badge tone="info">ICP: {icpProfile.name}</Badge>}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleStartDiscovery} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                label="Industry / Business Niche"
                placeholder="e.g., B2B FinTech SaaS"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
              <Input
                label="Target Location"
                placeholder="e.g., United States, Europe"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <Input
                label="Company Size"
                placeholder="e.g., 50-200 employees"
                value={companySize}
                onChange={(e) => setCompanySize(e.target.value)}
              />
              <Select
                label="Max Candidates"
                value={maxResults}
                onChange={(e) => setMaxResults(e.target.value)}
                options={[
                  { value: '2', label: '2 Companies' },
                  { value: '3', label: '3 Companies' },
                  { value: '5', label: '5 Companies' },
                  { value: '8', label: '8 Companies' },
                  { value: '10', label: '10 Companies' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Input
                label="Keywords / Pain Point Focus (Optional)"
                placeholder="e.g., invoice automation, developer workflow, API platform"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
              />
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Target Website URLs (Optional, comma or line separated)
                </label>
                <input
                  type="text"
                  placeholder="https://resend.com, https://posthog.com"
                  value={targetUrlsText}
                  onChange={(e) => setTargetUrlsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-400">
                Verified public sources only — contacts are never fabricated when not published on official pages.
              </p>
              <Button type="submit" variant="primary" disabled={isJobRunning}>
                {isJobRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {isJobRunning ? 'Discovering & Qualifying...' : 'Start Lead Discovery'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Saved Discovery Runs Sidebar */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-1.5 text-sm">
                <History className="h-4 w-4 text-cyan-400" />
                Discovery History
              </CardTitle>
              <CardDescription>{discoveryJobs.length} saved run(s)</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {discoveryJobs.length === 0 ? (
              <p className="text-xs text-slate-400">No discovery jobs run yet.</p>
            ) : (
              discoveryJobs.map((job) => {
                const selected = activeDiscoveryJob?.id === job.id;
                const meta = JOB_STATUS_META[job.status] || JOB_STATUS_META.PENDING;
                return (
                  <div
                    key={job.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      selected
                        ? 'border-cyan-500/40 bg-blue-600/15'
                        : 'border-slate-800/80 bg-[#0b1120] hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadDiscoveryJob(job.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-slate-100">
                          {job.industry}
                        </span>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-400">
                        {job.location || 'Any location'} · {job.totalCandidatesFound ?? 0} found ({job.totalQualified ?? 0} qualified)
                      </p>
                    </button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Active Discovery Job Progress & Results Table */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>
                {activeDiscoveryJob
                  ? `Discovery Results: ${activeDiscoveryJob.industry}`
                  : 'Discovered Prospects'}
              </CardTitle>
              <CardDescription>
                {activeDiscoveryJob
                  ? `${activeDiscoveryJob.location || 'Any location'} · ${activeDiscoveryJob.companySize || 'Any size'}`
                  : 'Start a discovery run above or pick a previous run from history.'}
              </CardDescription>
            </div>
            {activeDiscoveryJob && (
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={jobMeta.tone}>{jobMeta.label}</Badge>
                {activeDiscoveryJob.modelUsed && (
                  <Badge tone="neutral">{activeDiscoveryJob.modelUsed}</Badge>
                )}
                {!isJobRunning && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => deleteDiscoveryJobById(activeDiscoveryJob.id)}
                    aria-label="Delete discovery job"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                  </Button>
                )}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {!activeDiscoveryJob ? (
              <EmptyState
                title="No discovery job selected"
                description="Enter your target niche and criteria above to discover and AI-qualify B2B companies."
              />
            ) : (
              <>
                {/* Progress & Stage Indicator */}
                <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-200">
                      {isJobRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />}
                      {activeDiscoveryJob.stageMessage || 'Preparing discovery run...'}
                    </span>
                    <span className="text-[11px] font-semibold text-cyan-300">
                      {activeDiscoveryJob.progressPct ?? 0}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        activeDiscoveryJob.status === 'FAILED'
                          ? 'bg-rose-500'
                          : activeDiscoveryJob.status === 'COMPLETED'
                            ? 'bg-emerald-400'
                            : 'bg-cyan-400'
                      }`}
                      style={{ width: `${activeDiscoveryJob.progressPct ?? 0}%` }}
                    />
                  </div>
                </div>

                {activeDiscoveryJob.status === 'FAILED' && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <div>
                      <p className="font-semibold text-rose-300">Discovery Execution Failed</p>
                      <p className="mt-0.5">{activeDiscoveryJob.errorMessage}</p>
                    </div>
                  </div>
                )}

                {prospects.length === 0 && activeDiscoveryJob.status === 'COMPLETED' && (
                  <EmptyState
                    title="No verified companies matched"
                    description="Try broader niche terms or provide explicit Target Website URLs above."
                  />
                )}

                {prospects.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-slate-800">
                    <table className="w-full min-w-[780px] text-left text-xs">
                      <thead className="border-b border-slate-800 bg-[#0b1120] text-[11px] font-medium text-slate-400">
                        <tr>
                          <th className="px-3.5 py-2.5">Company</th>
                          <th className="px-3 py-2.5">Profile</th>
                          <th className="px-3 py-2.5">Qualification Score</th>
                          <th className="px-3 py-2.5">Relevance / Fit</th>
                          <th className="px-3 py-2.5">Confidence</th>
                          <th className="px-3 py-2.5">Workspace</th>
                          <th className="px-3.5 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {prospects.map((prospect) => {
                          const isSaved =
                            prospect.status === 'SAVED' || Boolean(prospect.savedLeadId);
                          const isDismissed = prospect.status === 'DISMISSED';
                          const isDup = Boolean(prospect.workspaceDuplicate?.exists);
                          return (
                            <tr
                              key={prospect.id}
                              onClick={() => setSelectedProspectId(prospect.id)}
                              className="cursor-pointer transition-colors hover:bg-slate-800/40"
                            >
                              <td className="px-3.5 py-3">
                                <p className="font-medium text-slate-100">{prospect.companyName}</p>
                                {prospect.website && (
                                  <a
                                    href={prospect.website}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                                  >
                                    {prospect.normalizedDomain || prospect.website}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                )}
                              </td>
                              <td className="px-3 py-3 text-slate-300">
                                <p className="truncate max-w-[160px]">{prospect.industry || 'B2B'}</p>
                                <p className="text-[11px] text-slate-400">
                                  {prospect.location || 'Location unknown'}
                                </p>
                              </td>
                              <td className="px-3 py-3">
                                <div className="space-y-1">
                                  <LeadScoreBadge score={prospect.qualificationScore} />
                                  <div className="h-1 w-20 overflow-hidden rounded-full bg-slate-800">
                                    <div
                                      className="h-full rounded-full bg-cyan-400"
                                      style={{ width: `${prospect.qualificationScore}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3 text-slate-300">
                                <p>Rel: {prospect.industryRelevanceScore}/100</p>
                                <p className="text-[11px] text-slate-400">
                                  Fit: {prospect.companyFitScore}/100
                                </p>
                              </td>
                              <td className="px-3 py-3">
                                <Badge tone={CONFIDENCE_TONE[prospect.confidenceLevel] || 'neutral'}>
                                  {prospect.confidenceLevel}
                                </Badge>
                              </td>
                              <td className="px-3 py-3">
                                {isSaved ? (
                                  <Badge tone="success">
                                    <CheckCircle2 className="mr-1 h-3 w-3" />
                                    Saved
                                  </Badge>
                                ) : isDismissed ? (
                                  <Badge tone="neutral">Dismissed</Badge>
                                ) : isDup ? (
                                  <Badge tone="warning">Already in Workspace</Badge>
                                ) : (
                                  <Badge tone="info">New Prospect</Badge>
                                )}
                              </td>
                              <td
                                className="px-3.5 py-3 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  {!isSaved && !isDismissed && !isDup && (
                                    <Button
                                      variant="primary"
                                      size="xs"
                                      disabled={savingProspectId === prospect.id}
                                      onClick={() => handleQuickSave(prospect)}
                                    >
                                      <BookmarkPlus className="h-3 w-3" />
                                      {savingProspectId === prospect.id ? 'Saving...' : 'Save'}
                                    </Button>
                                  )}
                                  {!isSaved && !isDismissed && (
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      onClick={() => dismissDiscoveredProspect(prospect.id)}
                                      aria-label={`Dismiss ${prospect.companyName}`}
                                    >
                                      <XCircle className="h-3.5 w-3.5 text-slate-400" />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <DiscoveredProspectDrawer
        prospect={selectedProspect}
        campaigns={campaigns}
        onClose={() => setSelectedProspectId(null)}
        onSave={saveDiscoveredProspect}
        onDismiss={async (id) => {
          await dismissDiscoveredProspect(id);
          setSelectedProspectId(null);
        }}
      />

      <IcpConfigModal
        isOpen={icpModalOpen}
        onClose={() => setIcpModalOpen(false)}
        icpProfile={icpProfile}
        onSave={updateIcpProfile}
      />
    </div>
  );
}
