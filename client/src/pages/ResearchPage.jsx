import { useMemo, useState } from 'react';
import {
  Building2,
  Cpu,
  ExternalLink,
  Globe,
  History,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { IcpConfigModal } from '../components/research/IcpConfigModal.jsx';
import { ResearchReportPanel } from '../components/research/ResearchReportPanel.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { Input } from '../components/ui/Input.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

export function ResearchPage({ embedded = false }) {
  const {
    companies,
    icpProfile,
    researchReports,
    activeResearchJobs,
    createCompanyProfile,
    deleteCompanyProfile,
    updateIcpProfile,
    startCompanyResearchJob,
    rerunResearchJob,
    deleteResearchReportById,
    notify,
  } = useAppState();

  const [historyFilter, setHistoryFilter] = useState('');
  const [selectedId, setSelectedId] = useState(companies[0]?.id || '');
  const [selectedReportByCompany, setSelectedReportByCompany] = useState({});
  const [activeTab, setActiveTab] = useState('ai_report');
  const [icpModalOpen, setIcpModalOpen] = useState(false);
  const [startingCompanyId, setStartingCompanyId] = useState(null);
  const [companyInput, setCompanyInput] = useState('');
  const [websiteInput, setWebsiteInput] = useState('');
  const [industryInput, setIndustryInput] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredHistory = useMemo(() => {
    const q = historyFilter.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.company.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.website.toLowerCase().includes(q)
    );
  }, [companies, historyFilter]);

  const activeCompany =
    companies.find((c) => c.id === selectedId) || filteredHistory[0] || companies[0] || null;

  const companyHistory = useMemo(() => {
    if (!activeCompany) return [];
    return researchReports.filter((r) => r.companyId === activeCompany.id);
  }, [activeCompany, researchReports]);

  const activeJob = activeCompany ? activeResearchJobs[`company:${activeCompany.id}`] : null;
  const chosenReportId = activeCompany ? selectedReportByCompany[activeCompany.id] : null;
  const displayedReport =
    companyHistory.find((r) => r.id === chosenReportId) ||
    activeJob ||
    companyHistory[0] ||
    null;
  const isCompanyRunning =
    Boolean(activeCompany && startingCompanyId === activeCompany.id) ||
    ['PENDING', 'COLLECTING_INFO', 'ANALYZING'].includes(activeJob?.status) ||
    ['PENDING', 'COLLECTING_INFO', 'ANALYZING'].includes(displayedReport?.status);

  const handleRunCompanyResearch = async (company) => {
    if (!company) return;
    setActiveTab('ai_report');
    setStartingCompanyId(company.id);
    try {
      const started = await startCompanyResearchJob(company.id, company.company);
      setSelectedReportByCompany((prev) => ({ ...prev, [company.id]: started.id }));
    } catch (err) {
      notify('Unable to Start Research', err.message, 'warning');
    } finally {
      setStartingCompanyId(null);
    }
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    if (!companyInput.trim() || !websiteInput.trim()) {
      setFormError('Please provide both a company name and website URL.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const created = await createCompanyProfile({
        company: companyInput,
        website: websiteInput,
        industry: industryInput || 'B2B SaaS',
      });
      setSelectedId(created.id);
      setCompanyInput('');
      setWebsiteInput('');
      setIndustryInput('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save company.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title="Companies & Research"
          description="Gather live public website/search sources, run Gemini AI research, and evaluate configurable ICP fit and explainable lead scores."
          demoLabel={`${companies.length} Companies`}
          actions={
            <Button variant="secondary" onClick={() => setIcpModalOpen(true)}>
              <Target className="h-3.5 w-3.5 text-cyan-400" />
              Configure ICP
            </Button>
          }
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-cyan-400" />
          <span>
            Phase 4 AI Research Engine: Official public website collection + Gemini structured analysis + explainable ICP &amp; lead scoring persisted to Supabase PostgreSQL.
          </span>
        </div>
        {icpProfile && <Badge tone="info">ICP: {icpProfile.name}</Badge>}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-cyan-400" />
            <div>
              <CardTitle>Add Company Record</CardTitle>
              <CardDescription>Persist a target B2B company directly to PostgreSQL</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveCompany} className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Input
              label="Company Name"
              placeholder="e.g. Horizon Freight Labs"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
            />
            <Input
              label="Company Website"
              placeholder="https://horizonfreight.example.com"
              value={websiteInput}
              onChange={(e) => setWebsiteInput(e.target.value)}
            />
            <Input
              label="Industry (Optional)"
              placeholder="e.g. Logistics & SaaS"
              value={industryInput}
              onChange={(e) => setIndustryInput(e.target.value)}
            />
            <div className="flex items-end">
              <Button type="submit" variant="primary" size="md" disabled={submitting} className="w-full">
                <Plus className="h-4 w-4" />
                {submitting ? 'Saving...' : 'Add Company'}
              </Button>
            </div>
          </form>
          {formError && <p className="mt-2 text-xs text-rose-400">{formError}</p>}
        </CardContent>
      </Card>

      {companies.length === 0 ? (
        <EmptyState
          title="No companies saved yet"
          description="Add a company above to store its profile in Supabase PostgreSQL."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-blue-400" />
                <CardTitle>Saved Companies</CardTitle>
              </div>
              <Badge tone="neutral">{filteredHistory.length}</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={historyFilter}
                  onChange={(e) => setHistoryFilter(e.target.value)}
                  placeholder="Search company..."
                  className="w-full rounded-lg border border-slate-800 bg-[#0b1120] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
                />
              </div>

              <div className="max-h-[480px] space-y-1.5 overflow-y-auto pr-1">
                {filteredHistory.map((item) => {
                  const isSelected = activeCompany?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        isSelected
                          ? 'border-cyan-500/40 bg-blue-600/15'
                          : 'border-slate-800/80 bg-[#0b1120] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-slate-100">
                          {item.company}
                        </span>
                        <Badge tone={item.researchStatus === 'Completed' ? 'info' : 'warning'}>
                          {item.researchStatus}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-400">
                        {item.industry} &middot; {item.country || 'Unknown'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {activeCompany && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-[#0b1120] text-cyan-400">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>{activeCompany.company}</CardTitle>
                    <CardDescription>{activeCompany.website || 'No website recorded'}</CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={activeCompany.researchStatus === 'Completed' ? 'success' : 'warning'}>
                    Status: {activeCompany.researchStatus}
                  </Badge>
                  <Button
                    variant="primary"
                    size="xs"
                    disabled={isCompanyRunning}
                    onClick={() => handleRunCompanyResearch(activeCompany)}
                  >
                    {isCompanyRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {isCompanyRunning ? 'Researching...' : 'Run AI Research'}
                  </Button>
                  <Button
                    variant="danger"
                    size="xs"
                    onClick={() => deleteCompanyProfile(activeCompany.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
                    <p className="text-[11px] text-slate-400">Industry</p>
                    <p className="mt-0.5 text-xs font-medium text-slate-100">{activeCompany.industry}</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
                    <p className="text-[11px] text-slate-400">Company Size</p>
                    <p className="mt-0.5 text-xs font-medium text-slate-100">{activeCompany.companySize}</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
                    <p className="text-[11px] text-slate-400">Location</p>
                    <p className="mt-0.5 text-xs font-medium text-slate-100">
                      {[activeCompany.city, activeCompany.country].filter(Boolean).join(', ') || 'Unknown'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3">
                    <p className="text-[11px] text-slate-400">Saved Reports</p>
                    <p className="mt-0.5 text-xs font-medium text-cyan-300">
                      {companyHistory.length} report(s)
                    </p>
                  </div>
                </div>

                {/* View Mode Switcher */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('ai_report')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'ai_report'
                        ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/35'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    AI Research Report ({companyHistory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('baseline')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'baseline'
                        ? 'bg-slate-800 text-slate-100 ring-1 ring-slate-700'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Company Baseline Summary
                  </button>
                </div>

                {activeTab === 'ai_report' ? (
                  <ResearchReportPanel
                    report={displayedReport}
                    history={companyHistory}
                    selectedReportId={displayedReport?.id}
                    onSelectReport={(reportId) =>
                      setSelectedReportByCompany((prev) => ({
                        ...prev,
                        [activeCompany.id]: reportId,
                      }))
                    }
                    onRunResearch={() => handleRunCompanyResearch(activeCompany)}
                    onRerunReport={async (reportId) => {
                      const next = await rerunResearchJob(reportId, activeCompany.company);
                      setSelectedReportByCompany((prev) => ({
                        ...prev,
                        [activeCompany.id]: next.id,
                      }));
                    }}
                    onDeleteReport={deleteResearchReportById}
                    isRunning={isCompanyRunning}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
                      <p className="font-semibold text-slate-200">
                        Workspace Company Profile {companyHistory.length === 0 ? '(Seeded / Manual Baseline)' : ''}
                      </p>
                      <p className="leading-relaxed text-slate-300">{activeCompany.businessModel || 'N/A'}</p>
                      <p className="leading-relaxed text-slate-400">{activeCompany.researchSummary}</p>
                    </div>

                    {activeCompany.technologies.length > 0 && (
                      <div className="space-y-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                          <Cpu className="h-3.5 w-3.5 text-blue-400" />
                          Technologies
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {activeCompany.technologies.map((tech) => (
                            <Badge key={tech} tone="neutral">
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
                        <p className="flex items-center gap-1.5 font-semibold text-slate-200">
                          <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                          Pain Points
                        </p>
                        <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
                          {activeCompany.painPoints.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-4 text-xs">
                        <p className="font-semibold text-cyan-300">AI Automation Opportunities</p>
                        <p className="mt-2 leading-relaxed text-slate-200">{activeCompany.aiOpportunity}</p>
                      </div>
                    </div>

                    {activeCompany.sources.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-300">Source References</p>
                        <div className="flex flex-wrap gap-2">
                          {activeCompany.sources.map((src, idx) => (
                            <a
                              key={idx}
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b1120] px-2.5 py-1.5 text-xs text-cyan-300 hover:border-slate-700"
                            >
                              <ExternalLink className="h-3 w-3" />
                              {src.label}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <IcpConfigModal
        isOpen={icpModalOpen}
        onClose={() => setIcpModalOpen(false)}
        icpProfile={icpProfile}
        onSave={updateIcpProfile}
      />
    </div>
  );
}
