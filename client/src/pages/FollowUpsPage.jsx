import { useMemo, useState } from 'react';
import { Loader2, Play, Plus, Search, Send, Sparkles } from 'lucide-react';
import { FollowUpDetails } from '../components/followups/FollowUpDetails.jsx';
import { FollowUpTable } from '../components/followups/FollowUpTable.jsx';
import { ScheduleEditor } from '../components/followups/ScheduleEditor.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Input, Textarea } from '../components/ui/Input.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { FOLLOW_UP_STATUSES } from '../utils/constants.js';

export function FollowUpsPage({ embedded = false }) {
  const {
    followUps,
    leads,
    campaigns,
    gmailStatus,
    orchestrationStatus,
    createFollowUp,
    scheduleUnrepliedFollowUps,
    orchestrateFollowUps,
    processDueApprovedFollowUps,
    approveFollowUp,
    sendFollowUp,
    updateFollowUp,
    deleteFollowUp,
    notify,
  } = useAppState();

  const [tab, setTab] = useState('All');
  const [search, setSearch] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [editId, setEditId] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [orchestrating, setOrchestrating] = useState(false);
  const [dispatchingDue, setDispatchingDue] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    leadId: '',
    campaignId: '',
    sequenceNumber: 1,
    scheduledDate: new Date().toISOString().slice(0, 10),
    subject: '',
    message: '',
  });
  const [createError, setCreateError] = useState('');

  const eligibleLeads = useMemo(
    () => leads.filter((l) => !l.optedOut && l.status !== 'Suppressed'),
    [leads]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return followUps.filter((fu) => {
      if (tab !== 'All' && fu.status !== tab) return false;
      if (q) {
        const hay = `${fu.leadName} ${fu.company} ${fu.campaignName} ${fu.messagePreview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [followUps, tab, search]);

  const detailTarget = followUps.find((f) => f.id === detailId) || null;
  const editTarget = followUps.find((f) => f.id === editId) || null;

  const handleScanUnreplied = async () => {
    setScanning(true);
    try {
      await scheduleUnrepliedFollowUps({ intervalDays: 0, limit: 10, generateWithAi: true });
    } catch (err) {
      notify('Follow-up Scan Failed', err.message, 'warning');
    } finally {
      setScanning(false);
    }
  };

  const handleRunOrchestrator = async () => {
    setOrchestrating(true);
    try {
      await orchestrateFollowUps({ intervalDays: 0, limit: 10, generateWithAi: true });
    } catch (err) {
      notify('Orchestrator Failed', err.message, 'warning');
    } finally {
      setOrchestrating(false);
    }
  };

  const handleDispatchDue = async () => {
    setDispatchingDue(true);
    try {
      await processDueApprovedFollowUps();
    } catch (err) {
      notify('Dispatch Failed', err.message, 'warning');
    } finally {
      setDispatchingDue(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const targetLeadId = createForm.leadId || eligibleLeads[0]?.id;
    if (!targetLeadId || !createForm.message.trim()) {
      setCreateError('Non-suppressed lead and follow-up message are required.');
      return;
    }
    setCreateError('');
    try {
      await createFollowUp({
        leadId: targetLeadId,
        campaignId: createForm.campaignId || null,
        sequenceNumber: Number(createForm.sequenceNumber) || 1,
        scheduledAt: new Date(`${createForm.scheduledDate}T09:00:00Z`).toISOString(),
        status: 'Pending Approval',
        subject: createForm.subject.trim() || null,
        message: createForm.message.trim(),
      });
      setCreateOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create follow-up.');
    }
  };

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title="Intelligent Follow-ups"
          description="Persistent follow-up scheduling for un-replied leads. All generated follow-ups require explicit approval before Gmail sending and auto-cancel on replies or opt-outs."
          demoLabel="Approval-Gated Engine"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                disabled={orchestrating}
                onClick={handleRunOrchestrator}
              >
                {orchestrating ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                ) : (
                  <Play className="h-4 w-4 text-emerald-400" />
                )}
                {orchestrating ? 'Orchestrating...' : 'Run Orchestrator'}
              </Button>
              {gmailStatus.connected && (
                <Button
                  variant="outline"
                  disabled={dispatchingDue}
                  onClick={handleDispatchDue}
                >
                  {dispatchingDue ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 text-cyan-400" />
                  )}
                  Dispatch Approved Due
                </Button>
              )}
              <Button variant="secondary" disabled={scanning} onClick={handleScanUnreplied}>
                {scanning ? (
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                ) : (
                  <Sparkles className="h-4 w-4 text-cyan-400" />
                )}
                {scanning ? 'Scanning Un-replied...' : 'Generate AI Follow-ups'}
              </Button>
              <Button
                variant="primary"
                disabled={eligibleLeads.length === 0}
                onClick={() => {
                  setCreateForm((p) => ({ ...p, leadId: eligibleLeads[0]?.id || '' }));
                  setCreateError('');
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Schedule Follow-up
              </Button>
            </div>
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#0f1629] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-100">Follow-up Recommendations &amp; Schedule</p>
            <p className="text-xs text-slate-400">
              AI-generated follow-up sequences requiring human approval; auto-cancelled on replies or opt-outs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="xs" disabled={orchestrating} onClick={handleRunOrchestrator}>
              {orchestrating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              ) : (
                <Play className="h-3.5 w-3.5 text-emerald-400" />
              )}
              {orchestrating ? 'Orchestrating...' : 'Run Orchestrator'}
            </Button>
            {gmailStatus.connected && (
              <Button variant="outline" size="xs" disabled={dispatchingDue} onClick={handleDispatchDue}>
                <Send className="h-3.5 w-3.5 text-cyan-400" />
                Dispatch Approved Due
              </Button>
            )}
            <Button variant="secondary" size="xs" disabled={scanning} onClick={handleScanUnreplied}>
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              {scanning ? 'Scanning...' : 'Generate AI Follow-ups'}
            </Button>
            <Button
              variant="primary"
              size="xs"
              disabled={eligibleLeads.length === 0}
              onClick={() => {
                setCreateForm((p) => ({ ...p, leadId: eligibleLeads[0]?.id || '' }));
                setCreateError('');
                setCreateOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Schedule Follow-up
            </Button>
          </div>
        </div>
      )}

      {orchestrationStatus && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-4 py-2.5 text-xs text-slate-300">
          <span>
            Background Reply Monitor &amp; Sequence Orchestrator:{' '}
            <strong className={orchestrationStatus.enabled ? 'text-emerald-300' : 'text-amber-300'}>
              {orchestrationStatus.enabled
                ? `Active (${Math.round((orchestrationStatus.intervalMs || 60000) / 1000)}s interval)`
                : 'Manual Mode'}
            </strong>
            {orchestrationStatus.lastUserRun?.ranAt
              ? ` · Last persisted run (${orchestrationStatus.lastUserRun.triggerType || 'MANUAL'}, ${orchestrationStatus.lastUserRun.status || 'COMPLETED'}): ${new Date(orchestrationStatus.lastUserRun.ranAt).toLocaleTimeString()}`
              : ''}
            {orchestrationStatus.retryPendingCount > 0
              ? ` · ${orchestrationStatus.retryPendingCount} retry queued`
              : ''}
            {orchestrationStatus.recoveredInterruptedCount > 0
              ? ` · ${orchestrationStatus.recoveredInterruptedCount} restart-recovered`
              : ''}
          </span>
          <span className="text-[11px] text-slate-400">
            Pending approvals are never dispatched automatically.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#0f1629] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...FOLLOW_UP_STATUSES].map((status) => {
            const count =
              status === 'All'
                ? followUps.length
                : followUps.filter((f) => f.status === status).length;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setTab(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === status
                    ? 'border border-cyan-500/30 bg-blue-600/20 text-cyan-300'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                {status} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lead, company..."
            className="w-56 rounded-lg border border-slate-800 bg-[#0b1120] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
          />
        </div>
      </div>

      <FollowUpTable
        followUps={filtered}
        gmailConnected={Boolean(gmailStatus.connected)}
        onView={(fu) => setDetailId(fu.id)}
        onEdit={(fu) => setEditId(fu.id)}
        onApprove={async (fu) => {
          try {
            await approveFollowUp(fu.id);
          } catch (err) {
            notify('Approval Failed', err.message, 'warning');
          }
        }}
        onSend={async (fu) => {
          try {
            await sendFollowUp(fu.id);
          } catch (err) {
            notify('Send Failed', err.message, 'warning');
          }
        }}
        onCancel={(fu) =>
          updateFollowUp(fu.id, { status: 'Cancelled' }, 'Follow-up Cancelled')
        }
        onDelete={(fu) => deleteFollowUp(fu.id)}
      />

      <FollowUpDetails
        followUp={detailTarget}
        gmailConnected={Boolean(gmailStatus.connected)}
        onClose={() => setDetailId(null)}
        onEdit={(fu) => setEditId(fu.id)}
        onApprove={async (fu) => {
          try {
            await approveFollowUp(fu.id);
          } catch (err) {
            notify('Approval Failed', err.message, 'warning');
          }
        }}
        onSend={async (fu) => {
          try {
            await sendFollowUp(fu.id);
            setDetailId(null);
          } catch (err) {
            notify('Send Failed', err.message, 'warning');
          }
        }}
        onComplete={(fu) => {
          updateFollowUp(fu.id, { status: 'Completed' }, 'Follow-up Completed');
          setDetailId(null);
        }}
        onCancel={(fu) => {
          updateFollowUp(fu.id, { status: 'Cancelled' }, 'Follow-up Cancelled');
          setDetailId(null);
        }}
      />

      <ScheduleEditor
        followUp={editTarget}
        onClose={() => setEditId(null)}
        onSave={(id, updates) => updateFollowUp(id, updates, 'Schedule Updated')}
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Follow-up"
        subtitle="Create a new approval-gated follow-up step persisted in PostgreSQL"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="create-followup-form">
              Save Follow-up
            </Button>
          </>
        }
      >
        <form id="create-followup-form" onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Lead"
              value={createForm.leadId}
              onChange={(e) => setCreateForm((p) => ({ ...p, leadId: e.target.value }))}
              options={eligibleLeads.map((l) => ({
                value: l.id,
                label: `${l.contactName} (${l.company})`,
              }))}
            />
            <Select
              label="Campaign (Optional)"
              value={createForm.campaignId}
              onChange={(e) => setCreateForm((p) => ({ ...p, campaignId: e.target.value }))}
              options={[
                { value: '', label: 'General' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Input
              label="Sequence Step #"
              type="number"
              min={1}
              max={10}
              value={createForm.sequenceNumber}
              onChange={(e) => setCreateForm((p) => ({ ...p, sequenceNumber: e.target.value }))}
            />
            <Input
              label="Scheduled Date"
              type="date"
              value={createForm.scheduledDate}
              onChange={(e) => setCreateForm((p) => ({ ...p, scheduledDate: e.target.value }))}
            />
          </div>
          <Input
            label="Subject"
            value={createForm.subject}
            onChange={(e) => setCreateForm((p) => ({ ...p, subject: e.target.value }))}
          />
          <Textarea
            label="Message"
            rows={4}
            value={createForm.message}
            onChange={(e) => setCreateForm((p) => ({ ...p, message: e.target.value }))}
          />
          {createError && <p className="text-xs text-rose-400">{createError}</p>}
        </form>
      </Modal>
    </div>
  );
}
