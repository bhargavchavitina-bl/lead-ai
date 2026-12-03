import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  HelpCircle,
  Lightbulb,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const JOB_STATUS_META = {
  PENDING: { label: 'Pending', tone: 'warning', step: 1 },
  COLLECTING_INFO: { label: 'Collecting Info', tone: 'info', step: 2 },
  ANALYZING: { label: 'Analyzing with Gemini', tone: 'info', step: 3 },
  COMPLETED: { label: 'Completed', tone: 'success', step: 4 },
  FAILED: { label: 'Failed', tone: 'danger', step: 0 },
};

const CONFIDENCE_META = {
  HIGH: { label: 'High Confidence', tone: 'success' },
  MEDIUM: { label: 'Medium Confidence', tone: 'warning' },
  LOW: { label: 'Low Confidence', tone: 'danger' },
};

const ICP_CLASS_TONE = {
  HIGH_FIT: 'success',
  MODERATE_FIT: 'info',
  LOW_FIT: 'warning',
  POOR_FIT: 'danger',
};

function ScoreBar({ score = 0, barColor = 'bg-cyan-400' }) {
  const safe = Math.min(100, Math.max(0, Number(score) || 0));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${safe}%` }} />
    </div>
  );
}

function StageProgress({ status, stageMessage }) {
  const meta = JOB_STATUS_META[status] || JOB_STATUS_META.PENDING;
  const stages = [
    { key: 'PENDING', label: 'Pending', num: 1 },
    { key: 'COLLECTING_INFO', label: 'Collecting Info', num: 2 },
    { key: 'ANALYZING', label: 'Analyzing', num: 3 },
    { key: 'COMPLETED', label: 'Completed', num: 4 },
  ];

  return (
    <div className="space-y-3 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-cyan-200">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
          <span>{stageMessage || `Research status: ${meta.label}...`}</span>
        </div>
        <Badge tone={meta.tone}>{meta.label}</Badge>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {stages.map((st) => {
          const active = meta.step >= st.num;
          return (
            <div
              key={st.key}
              className={`rounded-md border px-2 py-1.5 text-center text-[11px] font-medium ${
                active
                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#0b1120] text-slate-500'
              }`}
            >
              {st.num}. {st.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ResearchReportPanel({
  report,
  history = [],
  selectedReportId,
  onSelectReport,
  onRunResearch,
  onRerunReport,
  onDeleteReport,
  isRunning = false,
  compact = false,
}) {
  const activeStatus = report?.status;
  const isInFlight =
    isRunning || ['PENDING', 'COLLECTING_INFO', 'ANALYZING'].includes(activeStatus);

  if (!report && !isInFlight) {
    return (
      <div className="space-y-3 rounded-lg border border-dashed border-slate-700/80 bg-[#0b1120] p-5 text-center">
        <Sparkles className="mx-auto h-6 w-6 text-cyan-400" />
        <p className="text-sm font-medium text-slate-100">No AI Research Report Generated Yet</p>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-400">
          Any existing company description or summary shown elsewhere is Phase 3 baseline workspace data. Run Phase 4 AI Research to collect public sources, evaluate ICP fit, and compute an explainable lead score via Gemini.
        </p>
        {onRunResearch && (
          <div className="pt-1">
            <Button variant="primary" size="sm" onClick={onRunResearch}>
              <Sparkles className="h-3.5 w-3.5" />
              Run AI Research
            </Button>
          </div>
        )}
      </div>
    );
  }

  const statusMeta = JOB_STATUS_META[activeStatus] || JOB_STATUS_META.PENDING;
  const overview = report?.companyOverview || {};
  const verifiedFacts = Array.isArray(report?.verifiedFacts) ? report.verifiedFacts : [];
  const unknowns = Array.isArray(report?.unknownInformation) ? report.unknownInformation : [];
  const painPoints = Array.isArray(report?.painPointHypotheses) ? report.painPointHypotheses : [];
  const opportunities = Array.isArray(report?.automationOpportunities)
    ? report.automationOpportunities
    : [];
  const icpEval = report?.icpEvaluation || {};
  const leadBreakdown = report?.leadScoreBreakdown || {};
  const decisionMakers = Array.isArray(report?.decisionMakerRoles)
    ? report.decisionMakerRoles
    : [];
  const positiveSignals = Array.isArray(report?.positiveSignals) ? report.positiveSignals : [];
  const negativeSignals = Array.isArray(report?.negativeSignals) ? report.negativeSignals : [];
  const sources = Array.isArray(report?.sources) ? report.sources : [];
  const confidenceMeta = CONFIDENCE_META[report?.confidenceLevel] || CONFIDENCE_META.LOW;
  const icpTone = ICP_CLASS_TONE[report?.icpClassification] || 'neutral';

  return (
    <div className="space-y-4">
      {/* Top Status, History Selector & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          {report?.completedAt && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="h-3 w-3" />
              {new Date(report.completedAt).toISOString().replace('T', ' ').slice(0, 16)} UTC
            </span>
          )}
          {report?.modelUsed && (
            <Badge tone="neutral">{report.modelUsed}</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {history.length > 1 && onSelectReport && (
            <select
              aria-label="Select research report version"
              value={selectedReportId || report?.id || ''}
              onChange={(e) => onSelectReport(e.target.value)}
              className="rounded-md border border-slate-700 bg-[#080d1a] px-2 py-1 text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              {history.map((item, idx) => (
                <option key={item.id} value={item.id}>
                  {idx === 0 ? 'Latest — ' : ''}
                  {new Date(item.createdAt).toISOString().replace('T', ' ').slice(0, 16)} ({item.status})
                </option>
              ))}
            </select>
          )}

          {onRerunReport && report?.id && !isInFlight && (
            <Button variant="secondary" size="xs" onClick={() => onRerunReport(report.id)}>
              <RefreshCw className="h-3 w-3" />
              {activeStatus === 'FAILED' ? 'Retry Research' : 'Re-run Research'}
            </Button>
          )}

          {onDeleteReport && report?.id && !isInFlight && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onDeleteReport(report.id)}
              aria-label="Delete research report"
            >
              <Trash2 className="h-3 w-3 text-rose-400" />
            </Button>
          )}
        </div>
      </div>

      {isInFlight && (
        <StageProgress status={activeStatus} stageMessage={report?.stageMessage} />
      )}

      {activeStatus === 'FAILED' && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold text-rose-300">Research Execution Failed</p>
              <p className="mt-0.5 text-rose-200/90">
                {report.errorMessage || 'An upstream error prevented completion.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeStatus === 'COMPLETED' && (
        <>
          {/* Source Coverage Transparency Notice */}
          {overview.searchProviderStatus === 'not_configured' && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                External web search API is not configured (`RESEARCH_SEARCH_PROVIDER=none`). Analysis used live official website fetching ({sources.length} source(s)) plus workspace data, reflected transparently in the Research Confidence score.
              </span>
            </div>
          )}

          {/* Explainable ICP Fit + Lead Score + Separate Research Confidence */}
          <div className={`grid grid-cols-1 gap-3 ${compact ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase">
                  <Target className="h-3.5 w-3.5 text-cyan-400" />
                  ICP Fit Score
                </span>
                <Badge tone={icpTone}>{icpEval.classificationLabel || report.icpClassification}</Badge>
              </div>
              <p className="text-2xl font-bold text-slate-100">
                {report.overallIcpScore ?? 0}
                <span className="text-xs font-normal text-slate-500"> /100</span>
              </p>
              <ScoreBar score={report.overallIcpScore} barColor="bg-cyan-400" />
              <p className="text-[11px] text-slate-400">Profile: {icpEval.profileName || 'Default ICP'}</p>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Lead Score
                </span>
                <Badge tone="info">Explainable</Badge>
              </div>
              <p className="text-2xl font-bold text-slate-100">
                {report.overallLeadScore ?? 0}
                <span className="text-xs font-normal text-slate-500"> /100</span>
              </p>
              <ScoreBar score={report.overallLeadScore} barColor="bg-emerald-400" />
              <p className="text-[11px] text-slate-400">
                Weighted fit, need, automation &amp; evidence
              </p>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase">
                  <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
                  Evidence Confidence
                </span>
                <Badge tone={confidenceMeta.tone}>{confidenceMeta.label}</Badge>
              </div>
              <p className="text-2xl font-bold text-slate-100">
                {report.confidenceScore ?? 0}
                <span className="text-xs font-normal text-slate-500"> /100</span>
              </p>
              <ScoreBar score={report.confidenceScore} barColor="bg-amber-400" />
              <p className="text-[11px] text-slate-400">
                {sources.length} cited source(s) · {unknowns.length} gap(s)
              </p>
            </div>
          </div>

          {/* 1-4. Company Overview & Model */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-slate-200">Company Overview &amp; Business Model</p>
              <Badge tone="neutral">{overview.industry || 'Unknown'}</Badge>
            </div>
            <p className="leading-relaxed text-slate-300">{overview.description || 'Unknown'}</p>
            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-slate-400">Business Model</p>
                <p className="text-slate-200">{overview.businessModel || 'Unknown'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Target Customers</p>
                <p className="text-slate-200">{overview.targetMarket || 'Unknown'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Company Size (Evidence-Based)</p>
                <p className="text-slate-200">{overview.companySize || 'Unknown'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Locations / Regions</p>
                <p className="text-slate-200">
                  {overview.locations?.length ? overview.locations.join(', ') : 'Unknown'}
                </p>
              </div>
            </div>
            {overview.productsAndServices?.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] text-slate-400">Products &amp; Services</p>
                <div className="flex flex-wrap gap-1.5">
                  {overview.productsAndServices.map((item, i) => (
                    <Badge key={i} tone="neutral">{item}</Badge>
                  ))}
                </div>
              </div>
            )}
            {overview.technologies?.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[11px] text-slate-400">
                  <Cpu className="h-3 w-3 text-cyan-400" />
                  Observed Digital Stack / Signals
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {overview.technologies.map((tech, i) => (
                    <Badge key={i} tone="info">{tech}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 5. Verified Facts vs Unknown Information */}
          <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>
            <div className="space-y-2 rounded-lg border border-emerald-500/20 bg-[#0b1120] p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Facts ({verifiedFacts.length})
              </p>
              {verifiedFacts.length === 0 ? (
                <p className="text-slate-400">No directly verified external webpage facts could be confirmed.</p>
              ) : (
                <ul className="space-y-2">
                  {verifiedFacts.map((vf, idx) => (
                    <li key={idx} className="rounded border border-slate-800/80 bg-[#080d1a] p-2.5">
                      <p className="text-slate-200">{vf.fact}</p>
                      <p className="mt-1 text-[10px] text-slate-400">Source: {vf.sourceTitle}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                <HelpCircle className="h-3.5 w-3.5" />
                Unknown / Unverified Gaps ({unknowns.length})
              </p>
              {unknowns.length === 0 ? (
                <p className="text-slate-400">No major data gaps flagged.</p>
              ) : (
                <ul className="list-disc space-y-1 pl-4 text-slate-300">
                  {unknowns.map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* 6 & 7. Pain-Point Hypotheses & AI Automation Opportunities */}
          <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>
            <div className="space-y-2.5 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Lightbulb className="h-3.5 w-3.5" />
                Potential Pain Points (AI Hypotheses)
              </p>
              {painPoints.map((pp, idx) => (
                <div key={idx} className="rounded border border-slate-800/80 bg-[#080d1a] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="warning">{pp.category}</Badge>
                    <span className="text-[10px] text-slate-500">Hypothesis</span>
                  </div>
                  <p className="mt-1.5 font-medium text-slate-100">{pp.hypothesis}</p>
                  <p className="mt-1 text-slate-400">Why it may exist: {pp.whyItMayExist}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 rounded-lg border border-cyan-500/25 bg-[#0b1120] p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                AI Automation Opportunities
              </p>
              {opportunities.map((opp, idx) => (
                <div key={idx} className="rounded border border-cyan-500/20 bg-cyan-500/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-cyan-200">{opp.title}</span>
                    <Badge tone="info">{opp.category}</Badge>
                  </div>
                  <p className="mt-1 text-slate-300">{opp.description}</p>
                  <p className="mt-1 text-[11px] text-emerald-300/90">Impact: {opp.expectedImpact}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 8 & 9. Explainable ICP & Lead Scoring Breakdown */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <p className="font-semibold text-slate-200">ICP Qualification &amp; Explainable Lead Scoring</p>
            <p className="leading-relaxed text-slate-400">{leadBreakdown.calculationExplanation}</p>

            {Array.isArray(icpEval.criteriaBreakdown) && icpEval.criteriaBreakdown.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {icpEval.criteriaBreakdown.map((item) => (
                  <div key={item.key} className="rounded border border-slate-800/80 bg-[#080d1a] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-200">{item.label}</span>
                      <span className="text-[11px] text-cyan-300">
                        {item.score}/100 ({item.weightPercent}% wt)
                      </span>
                    </div>
                    <div className="my-1.5">
                      <ScoreBar score={item.score} barColor="bg-blue-400" />
                    </div>
                    <p className="text-[11px] text-slate-400">{item.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 10 & 11. Buying Signals vs Risks */}
          <div className={`grid grid-cols-1 gap-3 ${compact ? '' : 'md:grid-cols-2'}`}>
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <TrendingUp className="h-3.5 w-3.5" />
                Positive Buying Signals
              </p>
              <ul className="list-disc space-y-1 pl-4 text-slate-300">
                {positiveSignals.map((sig, i) => (
                  <li key={i}>{sig}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-rose-300">
                <TrendingDown className="h-3.5 w-3.5" />
                Negative Signals &amp; Risks
              </p>
              <ul className="list-disc space-y-1 pl-4 text-slate-300">
                {negativeSignals.map((sig, i) => (
                  <li key={i}>{sig}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 12, 13, 14. Decision Makers, Recommended Angle, Next Action */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-200">
                <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
                Target Decision-Maker Roles (Role Suggestions Only)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {decisionMakers.map((role, idx) => (
                  <Badge key={idx} tone="neutral">{role}</Badge>
                ))}
              </div>
            </div>
            <div className="border-t border-slate-800/80 pt-2.5">
              <p className="font-semibold text-slate-200">Recommended Outreach Angle (Advisory Only)</p>
              <p className="mt-1 text-slate-300">{report.recommendedOutreachAngle}</p>
            </div>
            <div className="border-t border-slate-800/80 pt-2.5">
              <p className="font-semibold text-slate-200">Suggested Next Action</p>
              <p className="mt-1 text-cyan-300">{report.suggestedNextAction}</p>
            </div>
          </div>

          {/* 15. Sources & Citations */}
          <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <p className="font-semibold text-slate-200">Cited Research Sources ({sources.length})</p>
            {sources.length === 0 ? (
              <p className="text-slate-400">
                No accessible public web URLs returned live content during this run.
              </p>
            ) : (
              <div className="space-y-2">
                {sources.map((src) => (
                  <div
                    key={src.id || src.url}
                    className="flex flex-wrap items-start justify-between gap-2 rounded border border-slate-800/80 bg-[#080d1a] p-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-cyan-300 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span className="truncate">{src.title}</span>
                      </a>
                      {src.snippet && <p className="text-[11px] text-slate-400">{src.snippet}</p>}
                    </div>
                    <Badge tone={src.sourceType === 'WEB_SEARCH' ? 'info' : 'neutral'}>
                      {src.sourceType === 'WEB_SEARCH' ? 'Web Search' : 'Official Website'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
