import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Search } from 'lucide-react';
import { ApprovalControls } from '../components/outreach/ApprovalControls.jsx';
import { EmailEditor } from '../components/outreach/EmailEditor.jsx';
import { EmailPreview } from '../components/outreach/EmailPreview.jsx';
import { EmailTable } from '../components/outreach/EmailTable.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

const TABS = [
  { key: 'All', label: 'All' },
  { key: 'Draft', label: 'Drafts' },
  { key: 'Pending Approval', label: 'Pending Approval' },
  { key: 'Scheduled', label: 'Scheduled' },
  { key: 'Sent', label: 'Sent' },
  { key: 'Failed', label: 'Failed' },
];

export function OutreachPage() {
  const { outreachEmails, updateOutreachEmail, notify } = useAppState();

  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(outreachEmails[0]?.id || null);
  const [isEditing, setIsEditing] = useState(false);
  const [draftForm, setDraftForm] = useState({ recipientEmail: '', subject: '', body: '' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return outreachEmails.filter((email) => {
      if (activeTab !== 'All' && email.status !== activeTab) return false;
      if (q) {
        const hay = `${email.recipientName} ${email.company} ${email.subject} ${email.campaignName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [outreachEmails, activeTab, search]);

  const selectedEmail =
    filtered.find((e) => e.id === selectedId) || filtered[0] || null;

  useEffect(() => {
    if (selectedEmail) {
      setDraftForm({
        recipientEmail: selectedEmail.recipientEmail,
        subject: selectedEmail.subject,
        body: selectedEmail.body,
      });
      setIsEditing(false);
    }
  }, [selectedEmail?.id]);

  const handleFieldChange = (field, value) => {
    setDraftForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveDraft = async () => {
    if (!selectedEmail) return;
    await updateOutreachEmail(selectedEmail.id, {
      recipientEmail: draftForm.recipientEmail,
      subject: draftForm.subject,
      body: draftForm.body,
      status: 'Draft',
    });
    setIsEditing(false);
    notify('Draft Saved', 'Updated email draft in PostgreSQL.', 'success');
  };

  const handleApprove = async () => {
    if (!selectedEmail) return;
    await updateOutreachEmail(selectedEmail.id, {
      recipientEmail: isEditing ? draftForm.recipientEmail : selectedEmail.recipientEmail,
      subject: isEditing ? draftForm.subject : selectedEmail.subject,
      body: isEditing ? draftForm.body : selectedEmail.body,
      status: 'Scheduled',
    });
    setIsEditing(false);
    notify('Email Approved', 'Moved to Scheduled queue in PostgreSQL.', 'success');
  };

  const handleReject = async () => {
    if (!selectedEmail) return;
    await updateOutreachEmail(selectedEmail.id, { status: 'Draft' });
    notify('Moved to Drafts', 'Outreach returned to Draft status in PostgreSQL.', 'info');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Outreach Queue"
        description="Review AI-drafted outreach messages, edit copy, and approve or reject messages before dispatch."
        demoLabel="No Real Emails Sent"
      />

      <div className="flex items-center gap-2.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
        <AlertCircle className="h-4 w-4 shrink-0 text-cyan-400" />
        <span>
          Demo Outreach Workspace: Approving or editing emails updates local demo state only. Real Gmail sending begins in Phase 6.
        </span>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#0f1629] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((tab) => {
            const count =
              tab.key === 'All'
                ? outreachEmails.length
                : outreachEmails.filter((e) => e.status === tab.key).length;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === tab.key
                    ? 'border border-cyan-500/30 bg-blue-600/20 text-cyan-300'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                {tab.label} ({count})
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
            placeholder="Search recipient, subject..."
            className="w-56 rounded-lg border border-slate-800 bg-[#0b1120] py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
          />
        </div>
      </div>

      {/* Table + Editor/Preview split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <EmailTable
            emails={filtered}
            selectedId={selectedEmail?.id}
            onSelect={(e) => setSelectedId(e.id)}
          />
        </div>

        <div className="xl:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>{isEditing ? 'Edit Outreach Draft' : 'Email Preview'}</CardTitle>
              {selectedEmail && (
                <ApprovalControls
                  isEditing={isEditing}
                  status={selectedEmail.status}
                  onToggleEdit={() => setIsEditing((p) => !p)}
                  onSaveDraft={handleSaveDraft}
                  onApprove={handleApprove}
                  onReject={handleReject}
                />
              )}
            </CardHeader>
            <CardContent>
              {selectedEmail ? (
                isEditing ? (
                  <EmailEditor
                    recipient={draftForm.recipientEmail}
                    subject={draftForm.subject}
                    body={draftForm.body}
                    onChange={handleFieldChange}
                  />
                ) : (
                  <EmailPreview email={selectedEmail} />
                )
              ) : (
                <p className="text-xs text-slate-400">Select an email to inspect or edit.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
