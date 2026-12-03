import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ExternalLink,
  Lightbulb,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Save,
  Sparkles,
  Target,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { LEAD_STATUSES } from '../../utils/constants.js';
import { ResearchReportPanel } from '../research/ResearchReportPanel.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';
import { LeadPriorityBadge } from './LeadPriorityBadge.jsx';
import { LeadQualificationPanel } from './LeadQualificationPanel.jsx';
import { LeadScoreBadge } from './LeadScoreBadge.jsx';
import { LeadStatusBadge } from './LeadStatusBadge.jsx';

export function LeadDetailsDrawer({
  lead,
  reports = [],
  activeJob = null,
  onRunResearch,
  onRerunReport,
  onDeleteReport,
  onQualifyLead,
  onFetchQualifications,
  onClose,
  onStatusChange,
  onEditLead,
  onDelete,
}) {
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [starting, setStarting] = useState(false);
  const [qualifications, setQualifications] = useState([]);
  const [loadingQualifications, setLoadingQualifications] = useState(false);
  const [selectedQualificationId, setSelectedQualificationId] = useState(null);
  const [qualifying, setQualifying] = useState(false);
  const [qualifyError, setQualifyError] = useState('');
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    jobTitle: '',
    phone: '',
    leadScore: 50,
    qualificationStatus: 'PENDING',
    notes: '',
  });

  useEffect(() => {
    setSelectedReportId(null);
    setSelectedQualificationId(null);
    setQualifyError('');
    setEditing(false);
    setEditError('');
    if (lead) {
      setEditForm({
        firstName: lead.firstName || '',
        lastName: lead.lastName || '',
        email: lead.contactEmail && lead.contactEmail !== 'No email' ? lead.contactEmail : '',
        jobTitle: lead.contactRole && lead.contactRole !== 'Contact' ? lead.contactRole : '',
        phone: lead.phone || '',
        leadScore: lead.leadScore ?? 50,
        qualificationStatus: lead.qualificationStatus || 'PENDING',
        notes: lead.notes || '',
      });
    } else {
      setQualifications([]);
    }
  }, [lead]);

  const leadId = lead?.id || null;

  useEffect(() => {
    let active = true;
    if (!leadId || !onFetchQualifications) {
      setQualifications([]);
      return undefined;
    }
    setLoadingQualifications(true);
    onFetchQualifications(leadId)
      .then((items) => {
        if (!active) return;
        setQualifications(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (!active) return;
        setQualifications([]);
      })
      .finally(() => {
        if (active) setLoadingQualifications(false);
      });

    return () => {
      active = false;
    };
  }, [leadId, onFetchQualifications]);

  const leadReports = useMemo(() => {
    if (!lead) return [];
    return reports.filter(
      (r) => r.leadId === lead.id || (lead.companyId && r.companyId === lead.companyId)
    );
  }, [lead, reports]);

  if (!lead) return null;

  const displayedReport =
    leadReports.find((r) => r.id === selectedReportId) || activeJob || leadReports[0] || null;
  const isBusy =
    starting ||
    ['PENDING', 'COLLECTING_INFO', 'ANALYZING'].includes(activeJob?.status) ||
    ['PENDING', 'COLLECTING_INFO', 'ANALYZING'].includes(displayedReport?.status);

  const handleTriggerResearch = async () => {
    if (!onRunResearch) return;
    setStarting(true);
    try {
      const started = await onRunResearch(lead);
      if (started?.id) setSelectedReportId(started.id);
    } finally {
      setStarting(false);
    }
  };

  const handleQualifyLead = async () => {
    if (!onQualifyLead || !lead) return;
    setQualifying(true);
    setQualifyError('');
    try {
      const result = await onQualifyLead(lead);
      if (result?.qualification) {
        setQualifications((prev) => [
          result.qualification,
          ...prev.filter((item) => item.id !== result.qualification.id),
        ]);
        setSelectedQualificationId(result.qualification.id);
      }
    } catch (err) {
      setQualifyError(err instanceof Error ? err.message : 'Unable to qualify lead against ICP.');
    } finally {
      setQualifying(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!onEditLead) return;
    if (!editForm.firstName.trim() || !editForm.lastName.trim()) {
      setEditError('First and last name are required.');
      return;
    }
    setEditError('');
    setSavingEdit(true);
    try {
      await onEditLead(lead.id, {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        email: editForm.email.trim() || null,
        jobTitle: editForm.jobTitle.trim() || null,
        phone: editForm.phone.trim() || null,
        leadScore: Number(editForm.leadScore),
        qualificationStatus: editForm.qualificationStatus,
        notes: editForm.notes.trim() || null,
      });
      setEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save lead changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <Drawer
      isOpen={Boolean(lead)}
      onClose={onClose}
      title={lead.company}
      subtitle={`${lead.industry} · ${lead.city}, ${lead.country} · ${lead.companySize}`}
      footer={
        onDelete && (
          <Button
            variant="danger"
            onClick={() => {
              onDelete(lead.id);
              onClose();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Lead
          </Button>
        )
      }
    >
      <div className="space-y-6">
        {/* Status & Score bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <LeadScoreBadge score={lead.leadScore} />
            <LeadPriorityBadge priorityLevel={lead.priorityLevel} score={lead.leadScore} />
            <LeadStatusBadge status={lead.status} />
            {onQualifyLead && (
              <Button
                variant="secondary"
                size="xs"
                disabled={qualifying}
                onClick={handleQualifyLead}
              >
                {qualifying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                ) : (
                  <Target className="h-3.5 w-3.5 text-emerald-400" />
                )}
                {qualifying ? 'Qualifying...' : 'Qualify Lead'}
              </Button>
            )}
            {onRunResearch && (
              <Button
                variant="primary"
                size="xs"
                disabled={isBusy}
                onClick={handleTriggerResearch}
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {isBusy ? 'Researching...' : displayedReport ? 'Run AI Research' : 'Research Lead'}
              </Button>
            )}
          </div>

          <div className="w-44">
            <Select
              aria-label="Update lead status"
              value={lead.status}
              onChange={(e) => onStatusChange(lead.id, e.target.value)}
              options={LEAD_STATUSES}
            />
          </div>
        </div>

        {/* Phase 5 AI ICP Qualification & Scoring Section */}
        <section className="space-y-2">
          <LeadQualificationPanel
            lead={lead}
            qualifications={qualifications}
            loadingHistory={loadingQualifications}
            selectedQualificationId={selectedQualificationId}
            onSelectQualification={setSelectedQualificationId}
            onQualifyLead={onQualifyLead ? handleQualifyLead : null}
            isQualifying={qualifying}
            qualifyError={qualifyError}
          />
        </section>

        {/* Phase 4 AI Research Intelligence Section */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            AI Research &amp; ICP Intelligence ({leadReports.length})
          </h3>
          <ResearchReportPanel
            compact
            report={displayedReport}
            history={leadReports}
            selectedReportId={displayedReport?.id}
            onSelectReport={setSelectedReportId}
            onRunResearch={handleTriggerResearch}
            onRerunReport={onRerunReport}
            onDeleteReport={onDeleteReport}
            isRunning={isBusy}
          />
        </section>

        {/* Contact Details (View / Edit) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
              Contact Details
            </h3>
            {onEditLead && (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setEditing((prev) => !prev);
                  setEditError('');
                }}
              >
                {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                {editing ? 'Cancel' : 'Edit Lead'}
              </Button>
            )}
          </div>

          {editing ? (
            <form
              onSubmit={handleSaveEdit}
              className="space-y-3 rounded-lg border border-cyan-500/30 bg-[#0b1120] p-4 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="First Name"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                />
                <Input
                  label="Last Name"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                />
                <Input
                  label="Email"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                />
                <Input
                  label="Job Title"
                  value={editForm.jobTitle}
                  onChange={(e) => setEditForm((p) => ({ ...p, jobTitle: e.target.value }))}
                />
                <Input
                  label="Phone"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                />
                <Input
                  label="Lead Score (0-100)"
                  type="number"
                  min={0}
                  max={100}
                  value={editForm.leadScore}
                  onChange={(e) => setEditForm((p) => ({ ...p, leadScore: e.target.value }))}
                />
              </div>
              <Select
                label="Qualification Status"
                value={editForm.qualificationStatus}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, qualificationStatus: e.target.value }))
                }
                options={[
                  { value: 'PENDING', label: 'Pending' },
                  { value: 'QUALIFIED', label: 'Qualified' },
                  { value: 'UNQUALIFIED', label: 'Unqualified' },
                ]}
              />
              <Input
                label="Notes"
                value={editForm.notes}
                onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
              />
              {editError && <p className="text-rose-400">{editError}</p>}
              <Button type="submit" variant="primary" size="xs" disabled={savingEdit}>
                <Save className="h-3.5 w-3.5" />
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-100">{lead.contactName}</p>
                <Badge
                  tone={
                    lead.qualificationStatus === 'QUALIFIED'
                      ? 'success'
                      : lead.qualificationStatus === 'UNQUALIFIED'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {lead.qualificationStatus}
                </Badge>
              </div>
              <p className="text-slate-400">{lead.contactRole}</p>
              <p className="flex items-center gap-1.5 text-cyan-300">
                <Mail className="h-3.5 w-3.5" />
                {lead.contactEmail}
              </p>
              <p className="flex items-center gap-1.5 text-slate-400">
                <MapPin className="h-3.5 w-3.5" />
                {lead.city}, {lead.country}
              </p>
              {lead.notes && <p className="pt-1 text-slate-400">Notes: {lead.notes}</p>}
            </div>
          )}
        </section>

        {/* Company Overview & Qualification */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
            <Building2 className="h-3.5 w-3.5 text-blue-400" />
            Company Overview &amp; Qualification
          </h3>
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <p className="text-slate-200">{lead.businessModel}</p>
            <div className="border-t border-slate-800/80 pt-3">
              <p className="font-medium text-slate-300">Qualification Explanation</p>
              <p className="mt-1 leading-relaxed text-slate-400">{lead.qualificationExplanation}</p>
            </div>
            <div className="border-t border-slate-800/80 pt-3">
              <p className="font-medium text-slate-300">Workspace Baseline Summary</p>
              <p className="mt-1 leading-relaxed text-slate-400">{lead.researchSummary}</p>
            </div>
          </div>
        </section>

        {/* Pain Points & AI Opportunity */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
            Pain Points &amp; AI Opportunity
          </h3>
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4 text-xs">
            <ul className="list-disc space-y-1 pl-4 text-slate-300">
              {lead.painPoints.map((p, idx) => (
                <li key={idx}>{p}</li>
              ))}
            </ul>
            <div className="rounded-md border border-cyan-500/25 bg-cyan-500/10 p-3">
              <p className="flex items-center gap-1.5 font-medium text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                AI Automation Opportunity
              </p>
              <p className="mt-1 text-slate-200">{lead.aiOpportunity}</p>
            </div>
          </div>
        </section>

        {/* Source Links */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Recorded Source Links
          </h3>
          <div className="flex flex-wrap gap-2">
            {lead.sources.map((src, idx) => (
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
        </section>

        {/* Activity Timeline */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Activity Timeline
          </h3>
          <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
            {lead.timeline.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-slate-200">{item.event}</span>
                <Badge tone="neutral">{item.time}</Badge>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Drawer>
  );
}
