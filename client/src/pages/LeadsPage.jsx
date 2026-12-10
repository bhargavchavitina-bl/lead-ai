import { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Compass, Plus, Target, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LeadDetailsDrawer } from '../components/leads/LeadDetailsDrawer.jsx';
import { LeadFilters } from '../components/leads/LeadFilters.jsx';
import { LeadTable } from '../components/leads/LeadTable.jsx';
import { IcpConfigModal } from '../components/research/IcpConfigModal.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent } from '../components/ui/Card.jsx';
import { Input } from '../components/ui/Input.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { resolvePriorityLevel } from '../utils/mappers.js';

const PAGE_SIZE = 8;

const EMPTY_LEAD_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  jobTitle: '',
  companyId: '',
  campaignId: '',
  leadScore: 75,
};

export function LeadsPage() {
  const {
    leads,
    companies,
    campaigns,
    icpProfile,
    researchReports,
    activeResearchJobs,
    createLead,
    updateLeadStatus,
    updateLeadDetails,
    deleteLead,
    updateIcpProfile,
    startLeadResearchJob,
    rerunResearchJob,
    deleteResearchReportById,
    qualifyLead,
    fetchLeadQualifications,
    notify,
  } = useAppState();

  const [icpModalOpen, setIcpModalOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [industry, setIndustry] = useState('all');
  const [country, setCountry] = useState('all');
  const [status, setStatus] = useState('all');
  const [qualificationStatus, setQualificationStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [minScore, setMinScore] = useState('0');
  const [sortBy, setSortBy] = useState('score_desc');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeLeadId, setActiveLeadId] = useState(null);
  const [qualifyingLeadId, setQualifyingLeadId] = useState(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [leadForm, setLeadForm] = useState(EMPTY_LEAD_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const industries = useMemo(
    () => Array.from(new Set(leads.map((l) => l.industry))).sort(),
    [leads]
  );
  const countries = useMemo(
    () => Array.from(new Set(leads.map((l) => l.country))).sort(),
    [leads]
  );

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = Number(minScore) || 0;

    const filtered = leads.filter((lead) => {
      if (industry !== 'all' && lead.industry !== industry) return false;
      if (country !== 'all' && lead.country !== country) return false;
      if (status !== 'all' && lead.status !== status) return false;
      if (qualificationStatus !== 'all' && lead.qualificationStatus !== qualificationStatus) {
        return false;
      }
      if (priority !== 'all' && resolvePriorityLevel(lead.priorityLevel, lead.leadScore) !== priority) {
        return false;
      }
      if (lead.leadScore < min) return false;
      if (q) {
        const hay = `${lead.company} ${lead.contactName} ${lead.contactRole} ${lead.industry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'score_asc' || sortBy === 'priority_asc') return a.leadScore - b.leadScore;
      if (sortBy === 'priority_desc') return b.leadScore - a.leadScore;
      if (sortBy === 'company_asc') return a.company.localeCompare(b.company);
      if (sortBy === 'recent') return b.lastActivity.localeCompare(a.lastActivity);
      return b.leadScore - a.leadScore;
    });
  }, [leads, search, industry, country, status, qualificationStatus, priority, minScore, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedLeads = filteredLeads.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeLead = leads.find((l) => l.id === activeLeadId) || null;

  const stats = useMemo(() => {
    const highPriority = leads.filter(
      (l) => resolvePriorityLevel(l.priorityLevel, l.leadScore) === 'HIGH_PRIORITY'
    ).length;
    const qualified = leads.filter((l) =>
      ['Qualified', 'Contacted', 'Interested', 'Meeting', 'Closed'].includes(l.status)
    ).length;
    const interested = leads.filter((l) => ['Interested', 'Meeting', 'Closed'].includes(l.status)).length;
    const avgScore = leads.length
      ? Math.round(leads.reduce((sum, l) => sum + l.leadScore, 0) / leads.length)
      : 0;
    return { total: leads.length, highPriority, qualified, interested, avgScore };
  }, [leads]);

  const handleResetFilters = () => {
    setSearch('');
    setIndustry('all');
    setCountry('all');
    setStatus('all');
    setQualificationStatus('all');
    setPriority('all');
    setMinScore('0');
    setSortBy('score_desc');
    setPage(1);
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleAllPage = () => {
    const pageIds = paginatedLeads.map((l) => l.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleCreateLead = async (e) => {
    e.preventDefault();
    if (!leadForm.firstName.trim() || !leadForm.lastName.trim()) {
      setFormError('First name and last name are required.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      await createLead({
        firstName: leadForm.firstName.trim(),
        lastName: leadForm.lastName.trim(),
        email: leadForm.email.trim() || null,
        jobTitle: leadForm.jobTitle.trim() || null,
        companyId: leadForm.companyId || null,
        campaignId: leadForm.campaignId || null,
        leadScore: Number(leadForm.leadScore) || 75,
        qualificationStatus: Number(leadForm.leadScore) >= 75 ? 'QUALIFIED' : 'PENDING',
        leadStatus: Number(leadForm.leadScore) >= 75 ? 'QUALIFIED' : 'NEW',
      });
      setLeadForm(EMPTY_LEAD_FORM);
      setAddModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create lead.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads Pipeline"
        description="Manage persisted prospect accounts in Supabase PostgreSQL, trigger AI company research, and inspect explainable ICP lead scores."
        demoLabel={`${filteredLeads.length} of ${leads.length} leads`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/agent?tab=discovery">
              <Button variant="secondary">
                <Compass className="h-4 w-4 text-cyan-400" />
                Discover Leads
              </Button>
            </Link>
            <Link to="/settings?section=business-profile">
              <Button variant="secondary">
                <Target className="h-4 w-4 text-emerald-400" />
                Business Profile &amp; ICP
              </Button>
            </Link>
            <Button variant="secondary" onClick={() => setIcpModalOpen(true)}>
              <Target className="h-4 w-4 text-cyan-400" />
              Quick Edit ICP
            </Button>
            <Button variant="primary" onClick={() => setAddModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-slate-400">Total Leads</p>
              <p className="mt-0.5 text-xl font-semibold text-slate-100">{stats.total}</p>
            </div>
            <Users className="h-4 w-4 text-cyan-400" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">High Priority (80+)</p>
            <p className="mt-0.5 text-xl font-semibold text-emerald-300">{stats.highPriority}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">Qualified &amp; Active</p>
            <p className="mt-0.5 text-xl font-semibold text-emerald-300">{stats.qualified}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">Interested / Meeting</p>
            <p className="mt-0.5 text-xl font-semibold text-cyan-300">{stats.interested}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">Average ICP Score</p>
            <p className="mt-0.5 text-xl font-semibold text-slate-100">{stats.avgScore}/100</p>
          </CardContent>
        </Card>
      </div>

      <LeadFilters
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        industry={industry}
        onIndustryChange={(v) => {
          setIndustry(v);
          setPage(1);
        }}
        country={country}
        onCountryChange={(v) => {
          setCountry(v);
          setPage(1);
        }}
        status={status}
        onStatusChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        qualificationStatus={qualificationStatus}
        onQualificationChange={(v) => {
          setQualificationStatus(v);
          setPage(1);
        }}
        priority={priority}
        onPriorityChange={(v) => {
          setPriority(v);
          setPage(1);
        }}
        minScore={minScore}
        onMinScoreChange={(v) => {
          setMinScore(v);
          setPage(1);
        }}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        industries={industries}
        countries={countries}
        onReset={handleResetFilters}
      />

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-4 py-2.5 text-xs">
          <span className="font-medium text-cyan-200">
            {selectedIds.length} lead(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="success"
              size="xs"
              onClick={() => {
                updateLeadStatus(selectedIds, 'Qualified');
                setSelectedIds([]);
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Qualified
            </Button>
            <Button
              variant="danger"
              size="xs"
              onClick={() => {
                updateLeadStatus(selectedIds, 'Suppressed');
                setSelectedIds([]);
              }}
            >
              <Ban className="h-3.5 w-3.5" />
              Suppress Selected
            </Button>
            <Button variant="ghost" size="xs" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      <LeadTable
        leads={paginatedLeads}
        selectedIds={selectedIds}
        onToggleRow={toggleRow}
        onToggleAllPage={toggleAllPage}
        onSelectLead={(lead) => setActiveLeadId(lead.id)}
        onQualifyLead={async (lead) => {
          setQualifyingLeadId(lead.id);
          try {
            return await qualifyLead(lead.id);
          } catch (err) {
            notify('Qualification Unavailable', err.message, 'warning');
            return null;
          } finally {
            setQualifyingLeadId(null);
          }
        }}
        qualifyingLeadId={qualifyingLeadId}
        onRunResearch={async (lead) => {
          try {
            await startLeadResearchJob(lead.id, lead.company);
          } catch (err) {
            notify('Research Unavailable', err.message, 'warning');
          }
        }}
        activeResearchJobs={activeResearchJobs}
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <LeadDetailsDrawer
        lead={activeLead}
        reports={researchReports}
        activeJob={
          activeLead
            ? activeResearchJobs[`lead:${activeLead.id}`] ||
              (activeLead.companyId
                ? activeResearchJobs[`company:${activeLead.companyId}`]
                : null)
            : null
        }
        onQualifyLead={async (lead) => {
          setQualifyingLeadId(lead.id);
          try {
            return await qualifyLead(lead.id);
          } catch (err) {
            notify('Qualification Unavailable', err.message, 'warning');
            return null;
          } finally {
            setQualifyingLeadId(null);
          }
        }}
        onFetchQualifications={fetchLeadQualifications}
        onRunResearch={async (lead) => {
          try {
            return await startLeadResearchJob(lead.id, lead.company);
          } catch (err) {
            notify('Research Unavailable', err.message, 'warning');
            return null;
          }
        }}
        onRerunReport={async (reportId) => {
          try {
            await rerunResearchJob(reportId, activeLead?.company);
          } catch (err) {
            notify('Re-run Unavailable', err.message, 'warning');
          }
        }}
        onDeleteReport={deleteResearchReportById}
        onClose={() => setActiveLeadId(null)}
        onStatusChange={(id, nextStatus) => updateLeadStatus(id, nextStatus)}
        onEditLead={updateLeadDetails}
        onDelete={deleteLead}
      />

      <IcpConfigModal
        isOpen={icpModalOpen}
        onClose={() => setIcpModalOpen(false)}
        icpProfile={icpProfile}
        onSave={updateIcpProfile}
      />

      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Lead"
        subtitle="Create a prospect record persisted in Supabase PostgreSQL"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="add-lead-form" disabled={saving}>
              {saving ? 'Saving...' : 'Create Lead'}
            </Button>
          </>
        }
      >
        <form id="add-lead-form" onSubmit={handleCreateLead} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="First Name"
              value={leadForm.firstName}
              onChange={(e) => setLeadForm((p) => ({ ...p, firstName: e.target.value }))}
            />
            <Input
              label="Last Name"
              value={leadForm.lastName}
              onChange={(e) => setLeadForm((p) => ({ ...p, lastName: e.target.value }))}
            />
            <Input
              label="Email"
              type="email"
              value={leadForm.email}
              onChange={(e) => setLeadForm((p) => ({ ...p, email: e.target.value }))}
            />
            <Input
              label="Job Title"
              value={leadForm.jobTitle}
              onChange={(e) => setLeadForm((p) => ({ ...p, jobTitle: e.target.value }))}
            />
            <Select
              label="Company (Optional)"
              value={leadForm.companyId}
              onChange={(e) => setLeadForm((p) => ({ ...p, companyId: e.target.value }))}
              options={[
                { value: '', label: 'Independent / Unassigned' },
                ...companies.map((c) => ({ value: c.id, label: c.company })),
              ]}
            />
            <Select
              label="Campaign (Optional)"
              value={leadForm.campaignId}
              onChange={(e) => setLeadForm((p) => ({ ...p, campaignId: e.target.value }))}
              options={[
                { value: '', label: 'Unassigned' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
          <Input
            label="Initial Lead Score (0-100)"
            type="number"
            min={0}
            max={100}
            value={leadForm.leadScore}
            onChange={(e) => setLeadForm((p) => ({ ...p, leadScore: e.target.value }))}
          />
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
        </form>
      </Modal>
    </div>
  );
}
