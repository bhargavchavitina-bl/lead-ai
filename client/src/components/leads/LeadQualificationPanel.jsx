import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  HelpCircle,
  History,
  Info,
  Loader2,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { LeadPriorityBadge } from './LeadPriorityBadge.jsx';

function barToneClass(score) {
  if (score >= 80) return 'bg-emerald-400';
  if (score >= 60) return 'bg-cyan-400';
  if (score >= 40) return 'bg-amber-400';
  return 'bg-rose-400';
}

function confidenceTone(level) {
  if (level === 'HIGH') return 'success';
  if (level === 'MEDIUM') return 'warning';
  return 'neutral';
}

export function LeadQualificationPanel({
  lead,
  qualifications = [],
  loadingHistory = false,
  selectedQualificationId = null,
  onSelectQualification,
  onQualifyLead,
  isQualifying = false,
  qualifyError = '',
}) {
  const activeQualification =
    qualifications.find((q) => q.id === selectedQualificationId) || qualifications[0] || null;

  const criteriaBreakdown = Array.isArray(activeQualification?.scoringBreakdown?.criteriaBreakdown)
    ? activeQualification.scoringBreakdown.criteriaBreakdown
    : [];
  const recommendedNextAction =
    activeQualification?.scoringBreakdown?.recommendedNextAction || '';
  const icpProfileName =
    activeQualification?.icpProfile?.name ||
    activeQualification?.scoringBreakdown?.icpProfileName ||
    'Active ICP';

  return (
    <div className="space-y-4 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-emerald-400" />
          <div>
            <p className="font-semibold text-slate-100">AI ICP Qualification Engine</p>
            <p className="text-[11px] text-slate-400">
              Evaluates verified workspace evidence against your weighted ICP rules.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/settings?section=business-profile"
            className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 hover:underline"
          >
            Edit ICP Rules
          </Link>
          {onQualifyLead && (
            <Button
              variant="secondary"
              size="xs"
              disabled={isQualifying}
              onClick={() => onQualifyLead(lead)}
            >
              {isQualifying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              ) : (
                <Target className="h-3.5 w-3.5 text-emerald-400" />
              )}
              {isQualifying
                ? 'Qualifying...'
                : activeQualification
                  ? 'Re-qualify Lead'
                  : 'Qualify Lead'}
            </Button>
          )}
        </div>
      </div>

      {qualifyError && (
        <div className="rounded-md border border-rose-500/35 bg-rose-500/10 p-3 text-rose-200">
          {qualifyError}
        </div>
      )}

      {loadingHistory ? (
        <div className="flex items-center gap-2 py-4 text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
          Loading qualification history...
        </div>
      ) : !activeQualification ? (
        <div className="rounded-md border border-dashed border-slate-800 bg-[#080d1a] p-4 text-center">
          <p className="font-medium text-slate-200">No structured ICP qualification run yet</p>
          <p className="mx-auto mt-1 max-w-md text-[11px] text-slate-400">
            Click <span className="text-emerald-300">Qualify Lead</span> to run Gemini against your
            configured ICP criteria, compute the 5-factor weighted score (0-100), and flag unknown
            information explicitly.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* History switcher when multiple runs exist */}
          {qualifications.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800/80 bg-[#080d1a] px-3 py-2">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <History className="h-3.5 w-3.5 text-cyan-400" />
                Qualification History ({qualifications.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {qualifications.map((item, idx) => {
                  const selected = item.id === activeQualification.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectQualification?.(item.id)}
                      className={`rounded px-2 py-0.5 text-[11px] transition-colors ${
                        selected
                          ? 'border border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                          : 'border border-slate-800 bg-[#0f1629] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      v{qualifications.length - idx} · {item.overallScore}/100
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-800/90 bg-[#080d1a] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-bold text-slate-100">
                {activeQualification.overallScore}/100
              </span>
              <LeadPriorityBadge
                priorityLevel={activeQualification.priorityLevel}
                score={activeQualification.overallScore}
              />
              <Badge tone={activeQualification.isIcpMatch ? 'success' : 'warning'}>
                {activeQualification.isIcpMatch ? 'ICP Match' : 'Weak ICP Match'}
              </Badge>
              <Badge tone={confidenceTone(activeQualification.confidenceLevel)}>
                Confidence: {activeQualification.confidenceLevel} ({activeQualification.confidenceScore}
                %)
              </Badge>
            </div>
            <div className="text-right text-[11px] text-slate-400">
              <span>{icpProfileName}</span>
              {activeQualification.createdAt && (
                <span className="ml-2 text-slate-500">
                  · {new Date(activeQualification.createdAt).toLocaleString()}
                </span>
              )}
            </div>
          </div>

          {/* 5-Criterion Weighted Score Breakdown */}
          {criteriaBreakdown.length > 0 && (
            <div className="space-y-2.5 rounded-md border border-slate-800/80 bg-[#080d1a] p-3">
              <p className="text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                Transparent Scoring Breakdown
              </p>
              <div className="space-y-2.5">
                {criteriaBreakdown.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium text-slate-200">{item.label}</span>
                      <span className="text-slate-400">
                        <span className="font-semibold text-slate-100">{item.score}/100</span>
                        {' · '}
                        {item.weightPercent}% weight ({item.weightedPoints} pts)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${barToneClass(item.score)}`}
                        style={{ width: `${Math.min(100, Math.max(0, item.score))}%` }}
                      />
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-400">{item.reason}</p>
                  </div>
                ))}
              </div>
              {activeQualification.scoreExplanation && (
                <p className="border-t border-slate-800/80 pt-2 text-[11px] leading-relaxed text-slate-500">
                  {activeQualification.scoreExplanation}
                </p>
              )}
            </div>
          )}

          {/* AI Qualification Explanation & Next Action */}
          <div className="space-y-2 rounded-md border border-slate-800/80 bg-[#080d1a] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
              <Info className="h-3.5 w-3.5 text-cyan-400" />
              AI Qualification Rationale
            </p>
            <p className="leading-relaxed text-slate-300">{activeQualification.aiExplanation}</p>
            {recommendedNextAction && (
              <div className="rounded border border-cyan-500/25 bg-cyan-500/10 p-2.5 text-[11px] text-cyan-200">
                <span className="font-semibold">Recommended Next Action: </span>
                {recommendedNextAction}
              </div>
            )}
          </div>

          {/* Business Opportunities */}
          {Array.isArray(activeQualification.opportunities) &&
            activeQualification.opportunities.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-slate-800/80 bg-[#080d1a] p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
                  <Compass className="h-3.5 w-3.5 text-cyan-400" />
                  Relevant Business Opportunities
                </p>
                <ul className="space-y-2 text-slate-300">
                  {activeQualification.opportunities.map((opp, idx) =>
                    typeof opp === 'string' ? (
                      <li key={idx} className="list-inside list-disc">
                        {opp}
                      </li>
                    ) : (
                      <li
                        key={idx}
                        className="rounded border border-slate-800/80 bg-[#0f1629] p-2.5"
                      >
                        <p className="font-semibold text-cyan-200">{opp.title}</p>
                        {opp.description && (
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                            {opp.description}
                          </p>
                        )}
                        {opp.alignmentReason && (
                          <p className="mt-1 text-[11px] text-slate-400">
                            <span className="font-medium text-slate-300">ICP Alignment: </span>
                            {opp.alignmentReason}
                          </p>
                        )}
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}

          {/* Verified Facts vs Assumptions */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5 rounded-md border border-emerald-500/25 bg-emerald-500/5 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Facts ({activeQualification.verifiedFacts?.length || 0})
              </p>
              {activeQualification.verifiedFacts?.length ? (
                <ul className="space-y-1.5 text-[11px] text-slate-300">
                  {activeQualification.verifiedFacts.map((item, idx) => {
                    const factText = typeof item === 'string' ? item : item?.fact || '';
                    const factSource = typeof item === 'object' && item !== null ? item?.source : '';
                    return (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                        <div>
                          <span>{factText}</span>
                          {factSource && (
                            <span className="ml-1.5 text-[10px] text-emerald-300/80">
                              ({factSource})
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[11px] text-slate-500">No verified external facts recorded.</p>
              )}
            </div>

            <div className="space-y-1.5 rounded-md border border-amber-500/25 bg-amber-500/5 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
                <AlertTriangle className="h-3.5 w-3.5" />
                AI Assumptions ({activeQualification.assumptions?.length || 0})
              </p>
              {activeQualification.assumptions?.length ? (
                <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                  {activeQualification.assumptions.map((item, idx) => (
                    <li key={idx}>
                      {typeof item === 'string'
                        ? item
                        : item?.assumption || item?.description || JSON.stringify(item)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-slate-500">No unverified assumptions made.</p>
              )}
            </div>
          </div>

          {/* Missing Information Indicators */}
          <div className="space-y-1.5 rounded-md border border-rose-500/25 bg-rose-500/5 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-rose-300 uppercase">
              <HelpCircle className="h-3.5 w-3.5" />
              Missing / Unknown Information ({activeQualification.missingInformation?.length || 0})
            </p>
            {activeQualification.missingInformation?.length ? (
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-rose-100/90">
                {activeQualification.missingInformation.map((gap, idx) => (
                  <li key={idx}>
                    {typeof gap === 'string'
                      ? gap
                      : gap?.field || gap?.description || JSON.stringify(gap)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-slate-400">
                No major qualification data gaps flagged.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
