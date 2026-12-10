import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApprovalControls } from '../components/outreach/ApprovalControls.jsx';
import { EmailEditor } from '../components/outreach/EmailEditor.jsx';
import { EmailPreview } from '../components/outreach/EmailPreview.jsx';
import { EmailTable } from '../components/outreach/EmailTable.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Textarea } from '../components/ui/Input.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { getGmailStatusMeta } from '../utils/gmailStatus.js';

const TABS = [
  { key: 'All', label: 'All' },
  { key: 'Pending Approval', label: 'Pending Approval' },
  { key: 'Approved', label: 'Approved' },
  { key: 'Draft', label: 'Drafts' },
  { key: 'Sent', label: 'Sent' },
  { key: 'Bounced', label: 'Bounced' },
  { key: 'Rejected', label: 'Rejected' },
  { key: 'Failed', label: 'Failed' },
];

export function OutreachPage() {
  const {
    outreachEmails,
    leads,
    campaigns,
    gmailStatus,
    generateOutreachEmail,
    updateOutreachEmail,
    approveOutreachEmail,
    rejectOutreachEmail,
    sendOutreachEmail,
    notify,
  } = useAppState();

  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(outreachEmails[0]?.id || null);
  const [isEditing, setIsEditing] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [draftForm, setDraftForm] = useState({ recipientEmail: '', subject: '', body: '' });

  const [genOpen, setGenOpen] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState('');
  const [genForm, setGenForm] = useState({
    leadId: '',
    campaignId: '',
    emailType: 'INITIAL',
    customInstructions: '',
  });

  const gmailMeta = getGmailStatusMeta(gmailStatus);

  const eligibleLeads = useMemo(
    () => leads.filter((l) => !l.optedOut && l.status !== 'Suppressed' && l.contactEmail !== 'No email'),
    [leads]
  );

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

  const selectedEmail = filtered.find((e) => e.id === selectedId) || filtered[0] || null;

  useEffect(() => {
    if (selectedEmail) {
      setDraftForm({
        recipientEmail: selectedEmail.recipientEmail,
        subject: selectedEmail.subject,
        body: selectedEmail.body,
      });
      setIsEditing(false);
    }
  }, [selectedEmail?.id, selectedEmail?.updatedAt]);

  const handleFieldChange = (field, value) => {
    setDraftForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveDraft = async () => {
    if (!selectedEmail) return;
    setActionBusy(true);
    try {
      await updateOutreachEmail(selectedEmail.id, {
        recipientEmail: draftForm.recipientEmail,
        subject: draftForm.subject,
        body: draftForm.body,
        status: 'Pending Approval',
      });
      setIsEditing(false);
      notify('Draft Saved', 'Updated email draft in Supabase PostgreSQL.', 'success');
    } catch {
      // toast handled in context
    } finally {
      setActionBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedEmail) return;
    setActionBusy(true);
    try {
      await approveOutreachEmail(
        selectedEmail.id,
        isEditing
          ? {
              recipientEmail: draftForm.recipientEmail,
              subject: draftForm.subject,
              body: draftForm.body,
            }
          : {}
      );
      setIsEditing(false);
    } catch (err) {
      notify('Approval Failed', err.message, 'warning');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedEmail) return;
    setActionBusy(true);
    try {
      await rejectOutreachEmail(selectedEmail.id, 'Rejected during operator review');
      setIsEditing(false);
    } catch (err) {
      notify('Reject Failed', err.message, 'warning');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSend = async () => {
    if (!selectedEmail) return;
    setActionBusy(true);
    try {
      await sendOutreachEmail(selectedEmail.id);
    } catch (err) {
      notify('Gmail Send Failed', err.message, 'warning');
    } finally {
      setActionBusy(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    const targetLeadId = genForm.leadId || eligibleLeads[0]?.id;
    if (!targetLeadId) {
      setGenError('Select a non-suppressed lead with a valid email address.');
      return;
    }
    setGenError('');
    setGenLoading(true);
    try {
      const created = await generateOutreachEmail({
        leadId: targetLeadId,
        campaignId: genForm.campaignId || null,
        emailType: genForm.emailType,
        customInstructions: genForm.customInstructions.trim() || undefined,
      });
      setSelectedId(created.id);
      setActiveTab('Pending Approval');
      setGenOpen(false);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate outreach draft.');
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Outreach & Approval Queue"
        description="Generate personalized AI sales emails from verified company research, inspect facts vs. assumptions, approve messages, and dispatch via Gmail."
        demoLabel={
          gmailStatus.connected
            ? `Gmail: ${gmailStatus.email}`
            : `Gmail: ${gmailMeta.label}`
        }
        actions={
          <Button
            variant="primary"
            disabled={eligibleLeads.length === 0}
            onClick={() => {
              setGenForm((p) => ({ ...p, leadId: eligibleLeads[0]?.id || '' }));
              setGenError('');
              setGenOpen(true);
            }}
          >
            <Sparkles className="h-4 w-4" />
            Generate AI Email
          </Button>
        }
      />

      {gmailStatus.connected ? (
        <div className="flex items-center justify-between gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Gmail Connected as <strong>{gmailStatus.email}</strong>. Only explicitly approved emails can be dispatched.
            </span>
          </div>
          <Link to="/settings?section=email" className="font-medium text-emerald-300 underline">
            Gmail Settings
          </Link>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Gmail Status: <strong>{gmailMeta.label}</strong>. {gmailMeta.summary}{' '}
              {gmailStatus.lastError ? `(${gmailStatus.lastError})` : ''}
            </span>
          </div>
          <Link to="/settings?section=email" className="shrink-0 font-medium text-amber-300 underline">
            {gmailStatus.status === 'RECONNECTION_REQUIRED' || gmailStatus.status === 'EXPIRED'
              ? 'Reconnect Gmail'
              : 'Connect Gmail'}
          </Link>
        </div>
      )}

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
              <CardTitle>{isEditing ? 'Edit Outreach Draft' : 'Email Preview & Approval'}</CardTitle>
              {selectedEmail && (
                <ApprovalControls
                  isEditing={isEditing}
                  status={selectedEmail.status}
                  busy={actionBusy}
                  gmailConnected={Boolean(gmailStatus.connected)}
                  onToggleEdit={() => setIsEditing((p) => !p)}
                  onSaveDraft={handleSaveDraft}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  onSend={handleSend}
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
                <p className="text-xs text-slate-400">
                  Select an email draft to inspect, edit, approve, or send via Gmail.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Generate AI Email Modal */}
      <Modal
        isOpen={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Personalized AI Email"
        subtitle="Uses Gemini + verified company research & ICP qualification without fabricating facts"
        footer={
          <>
            <Button variant="ghost" onClick={() => setGenOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="gen-outreach-form" disabled={genLoading}>
              {genLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {genLoading ? 'Generating...' : 'Generate Draft'}
            </Button>
          </>
        }
      >
        <form id="gen-outreach-form" onSubmit={handleGenerate} className="space-y-4">
          <Select
            label="Target Lead (with email)"
            value={genForm.leadId || eligibleLeads[0]?.id || ''}
            onChange={(e) => setGenForm((p) => ({ ...p, leadId: e.target.value }))}
            options={eligibleLeads.map((l) => ({
              value: l.id,
              label: `${l.contactName} (${l.company}) — Score ${l.leadScore}`,
            }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Campaign Context (Optional)"
              value={genForm.campaignId}
              onChange={(e) => setGenForm((p) => ({ ...p, campaignId: e.target.value }))}
              options={[
                { value: '', label: 'General Direct Outreach' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              label="Email Type"
              value={genForm.emailType}
              onChange={(e) => setGenForm((p) => ({ ...p, emailType: e.target.value }))}
              options={[
                { value: 'INITIAL', label: 'Initial Outreach' },
                { value: 'FOLLOW_UP', label: 'Follow-up Email' },
              ]}
            />
          </div>
          <Textarea
            label="Operator Guidance (Optional)"
            rows={3}
            placeholder="e.g., Focus on invoice reconciliation delays and keep CTA under 15 minutes..."
            value={genForm.customInstructions}
            onChange={(e) => setGenForm((p) => ({ ...p, customInstructions: e.target.value }))}
          />
          {genError && <p className="text-xs text-rose-400">{genError}</p>}
        </form>
      </Modal>
    </div>
  );
}
