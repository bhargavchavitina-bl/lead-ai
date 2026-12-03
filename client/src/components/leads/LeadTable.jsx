import { ChevronLeft, ChevronRight, Loader2, Sparkles, Target } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { LeadPriorityBadge } from './LeadPriorityBadge.jsx';
import { LeadScoreBadge } from './LeadScoreBadge.jsx';
import { LeadStatusBadge } from './LeadStatusBadge.jsx';

export function LeadTable({
  leads = [],
  selectedIds = [],
  onToggleRow,
  onToggleAllPage,
  onSelectLead,
  onRunResearch,
  onQualifyLead,
  qualifyingLeadId = null,
  activeResearchJobs = {},
  page,
  totalPages,
  onPageChange,
}) {
  if (leads.length === 0) {
    return (
      <EmptyState
        title="No matching leads found"
        description="Adjust your search term or filter criteria to view sample leads."
      />
    );
  }

  const allOnPageSelected = leads.every((l) => selectedIds.includes(l.id));

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800/90 bg-[#0f1629]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0b1120] text-[11px] font-medium text-slate-400">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={onToggleAllPage}
                  aria-label="Select all visible leads"
                  className="h-3.5 w-3.5 rounded border-slate-700 bg-[#080d1a] accent-cyan-500"
                />
              </th>
              <th className="px-3 py-3">Company</th>
              <th className="px-3 py-3">Contact</th>
              <th className="px-3 py-3">Industry</th>
              <th className="px-3 py-3">Location</th>
              <th className="px-3 py-3">Company Size</th>
              <th className="px-3 py-3">Lead Score</th>
              <th className="px-3 py-3">Priority</th>
              <th className="px-3 py-3">Qualification</th>
              <th className="px-3 py-3">Research</th>
              <th className="px-4 py-3">Last Activity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {leads.map((lead) => {
              const checked = selectedIds.includes(lead.id);
              return (
                <tr
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className={`cursor-pointer transition-colors hover:bg-slate-800/40 ${
                    checked ? 'bg-blue-950/20' : ''
                  }`}
                >
                  <td
                    className="px-4 py-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleRow(lead.id)}
                      aria-label={`Select ${lead.company}`}
                      className="h-3.5 w-3.5 rounded border-slate-700 bg-[#080d1a] accent-cyan-500"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-slate-100">{lead.company}</p>
                    <p className="text-[11px] text-slate-500">{lead.website.replace(/^https?:\/\//, '')}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="text-slate-200">{lead.contactName}</p>
                    <p className="text-[11px] text-slate-400">{lead.contactRole}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-300">{lead.industry}</td>
                  <td className="px-3 py-3 text-slate-300">
                    {lead.city}, {lead.country}
                  </td>
                  <td className="px-3 py-3 text-slate-300">{lead.companySize}</td>
                  <td className="px-3 py-3">
                    <LeadScoreBadge score={lead.leadScore} />
                  </td>
                  <td className="px-3 py-3">
                    <LeadPriorityBadge priorityLevel={lead.priorityLevel} score={lead.leadScore} />
                  </td>
                  <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-1.5">
                      <LeadStatusBadge status={lead.status} />
                      {onQualifyLead && (
                        <Button
                          variant="ghost"
                          size="xs"
                          disabled={qualifyingLeadId === lead.id}
                          onClick={() => onQualifyLead(lead)}
                          aria-label={`Qualify ${lead.company}`}
                          title="Run AI ICP Qualification"
                        >
                          {qualifyingLeadId === lead.id ? (
                            <Loader2 className="h-3 w-3 animate-spin text-emerald-400" />
                          ) : (
                            <Target className="h-3 w-3 text-emerald-400" />
                          )}
                        </Button>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                    {(() => {
                      const job =
                        activeResearchJobs[`lead:${lead.id}`] ||
                        (lead.companyId ? activeResearchJobs[`company:${lead.companyId}`] : null);
                      const isBusy = ['PENDING', 'COLLECTING_INFO', 'ANALYZING'].includes(job?.status);
                      return (
                        <div className="flex items-center gap-1.5">
                          <Badge tone={lead.researchStatus === 'Completed' ? 'info' : 'warning'}>
                            {isBusy ? 'Analyzing' : lead.researchStatus}
                          </Badge>
                          {onRunResearch && (
                            <Button
                              variant="ghost"
                              size="xs"
                              disabled={isBusy}
                              onClick={() => onRunResearch(lead)}
                              aria-label={`Research ${lead.company}`}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin text-cyan-400" />
                              ) : (
                                <Sparkles className="h-3 w-3 text-cyan-400" />
                              )}
                            </Button>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{lead.lastActivity}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
