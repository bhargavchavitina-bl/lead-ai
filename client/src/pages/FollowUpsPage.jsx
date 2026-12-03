import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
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

export function FollowUpsPage() {
  const { followUps, leads, campaigns, createFollowUp, updateFollowUp, deleteFollowUp } = useAppState();

  const [tab, setTab] = useState('All');
  const [search, setSearch] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [editId, setEditId] = useState(null);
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

  const handleCreate = async (e) => {
    e.preventDefault();
    const targetLeadId = createForm.leadId || leads[0]?.id;
    if (!targetLeadId || !createForm.message.trim()) {
      setCreateError('Lead and follow-up message are required.');
      return;
    }
    setCreateError('');
    await createFollowUp({
      leadId: targetLeadId,
      campaignId: createForm.campaignId || null,
      sequenceNumber: Number(createForm.sequenceNumber) || 1,
      scheduledAt: new Date(`${createForm.scheduledDate}T09:00:00Z`).toISOString(),
      status: 'Scheduled',
      subject: createForm.subject.trim() || null,
      message: createForm.message.trim(),
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Follow-ups"
        description="Manage scheduled, due, completed, and cancelled follow-up sequences persisted in PostgreSQL."
        demoLabel="Database Queue"
        actions={
          <Button
            variant="primary"
            disabled={leads.length === 0}
            onClick={() => {
              setCreateForm((p) => ({ ...p, leadId: leads[0]?.id || '' }));
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Schedule Follow-up
          </Button>
        }
      />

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
        onView={(fu) => setDetailId(fu.id)}
        onEdit={(fu) => setEditId(fu.id)}
        onCancel={(fu) =>
          updateFollowUp(fu.id, { status: 'Cancelled' }, 'Follow-up Cancelled')
        }
        onDelete={(fu) => deleteFollowUp(fu.id)}
      />

      <FollowUpDetails
        followUp={detailTarget}
        onClose={() => setDetailId(null)}
        onEdit={(fu) => setEditId(fu.id)}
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
        subtitle="Create a new follow-up sequence step in PostgreSQL"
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
              options={leads.map((l) => ({ value: l.id, label: `${l.contactName} (${l.company})` }))}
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
