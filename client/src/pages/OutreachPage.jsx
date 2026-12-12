import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Inbox,
  Link2,
  Loader2,
  Megaphone,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { CampaignsPage } from './CampaignsPage.jsx';
import { FollowUpsPage } from './FollowUpsPage.jsx';
import { InboxPage } from './InboxPage.jsx';
import { ApprovalControls } from '../components/outreach/ApprovalControls.jsx';
import { EmailEditor } from '../components/outreach/EmailEditor.jsx';
import { EmailPreview } from '../components/outreach/EmailPreview.jsx';
import { EmailTable } from '../components/outreach/EmailTable.jsx';
import { Badge } from '../components/ui/Badge.jsx';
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

export function OutreachPage({ initialTab = null }) {
  const {
    outreachEmails,
    inboxConversations,
    followUps,
    leads,
    campaigns,
    gmailStatus,
    generateOutreachEmail,
    updateOutreachEmail,
    approveOutreachEmail,
    rejectOutreachEmail,
    sendOutreachEmail,
    syncGmailReplies,
    startGmailConnect,
    verifyGmailConnection,
    disconnectGmail,
    refreshGmailStatus,
    notify,
  } = useAppState();

  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const [hubTab, setHubTab] = useState(
    initialTab || (['queue', 'inbox', 'followups', 'campaigns'].includes(urlTab) ? urlTab : 'queue')
  );
  const [syncingThreads, setSyncingThreads] = useState(false);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [callbackError, setCallbackError] = useState('');

  useEffect(() => {
    if (initialTab) {
      setHubTab(initialTab);
    } else if (urlTab && ['queue', 'inbox', 'followups', 'campaigns'].includes(urlTab)) {
      setHubTab(urlTab);
    }
    const gmailParam = searchParams.get('gmail');
    const reasonParam = searchParams.get('reason');
    if (gmailParam === 'connected') {
      setCallbackError('');
      refreshGmailStatus(true);
      notify('Gmail Connected', 'Google OAuth 2.0 tokens encrypted and stored.', 'success');
      setSearchParams(urlTab && urlTab !== 'queue' ? { tab: urlTab } : {});
    } else if (gmailParam === 'error') {
      const msg = reasonParam || 'OAuth authorization could not be completed.';
      setCallbackError(msg);
      refreshGmailStatus();
      notify('Gmail Connection Failed', msg, 'warning');
      setSearchParams(urlTab && urlTab !== 'queue' ? { tab: urlTab } : {});
    }
  }, [initialTab, urlTab, searchParams, refreshGmailStatus, notify, setSearchParams]);

  const selectHubTab = (key) => {
    setHubTab(key);
    if (key === 'queue') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: key });
    }
  };

  const unreadInboxCount = inboxConversations.filter((c) => c.unread && !c.archived).length;
  const pendingApprovalCount = outreachEmails.filter((e) => e.status === 'Pending Approval').length;
  const dueFollowUpsCount = followUps.filter((f) =>
    ['Due Today', 'Pending Approval', 'Approved'].includes(f.status)
  ).length;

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
        title="Outreach Command Hub"
        description="Manage Gmail connectivity, generate personalized AI emails from verified research, approve & send messages, synchronize replies with Gemini classification, and orchestrate follow-ups."
        demoLabel={
          gmailStatus.connected
            ? `Gmail: ${gmailStatus.email}`
            : `Gmail: ${gmailMeta.label}`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {gmailStatus.connected && (
              <Button
                variant="secondary"
                disabled={syncingThreads}
                onClick={async () => {
                  setSyncingThreads(true);
                  try {
                    await syncGmailReplies();
                  } catch (err) {
                    notify('Gmail Sync Unavailable', err.message, 'warning');
                  } finally {
                    setSyncingThreads(false);
                  }
                }}
              >
                {syncingThreads ? (
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                ) : (
                  <RefreshCw className="h-4 w-4 text-cyan-400" />
                )}
                {syncingThreads ? 'Syncing Replies...' : 'Sync Gmail Replies'}
              </Button>
            )}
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
          </div>
        }
      />

      {gmailStatus.connected ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Gmail Connected as <strong>{gmailStatus.email}</strong>. Only explicitly approved emails can be dispatched.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={gmailBusy}
              onClick={async () => {
                setGmailBusy(true);
                try {
                  await verifyGmailConnection();
                } catch (err) {
                  notify('Verification Failed', err.message, 'warning');
                } finally {
                  setGmailBusy(false);
                }
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Verify Session
            </Button>
            <Button
              variant="danger"
              size="xs"
              disabled={gmailBusy}
              onClick={async () => {
                setGmailBusy(true);
                try {
                  await disconnectGmail();
                } finally {
                  setGmailBusy(false);
                }
              }}
            >
              <Unlink className="h-3.5 w-3.5" />
              Disconnect
            </Button>
            <Link to="/settings?section=email" className="font-medium text-emerald-300 underline">
              Gmail Settings
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-start gap-2">
              {!gmailStatus.configured ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <div>
                <p>
                  Gmail Status: <strong>{gmailMeta.label}</strong>. {gmailMeta.summary}
                </p>
                {(callbackError || gmailStatus.lastError) && (
                  <p className="mt-0.5 text-[11px] text-rose-300">
                    Details: {callbackError || gmailStatus.lastError}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {gmailStatus.status === 'EXPIRED' && gmailStatus.configured && (
                <Button
                  variant="outline"
                  size="xs"
                  disabled={gmailBusy}
                  onClick={async () => {
                    setGmailBusy(true);
                    try {
                      await verifyGmailConnection();
                    } catch (err) {
                      notify('Token Refresh Failed', err.message, 'warning');
                    } finally {
                      setGmailBusy(false);
                    }
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh Token
                </Button>
              )}
              <Button
                variant="primary"
                size="xs"
                disabled={gmailBusy || !gmailStatus.configured}
                onClick={async () => {
                  setGmailBusy(true);
                  setCallbackError('');
                  try {
                    await startGmailConnect('/outreach');
                  } catch (err) {
                    notify('Gmail OAuth Unavailable', err.message, 'warning');
                    setGmailBusy(false);
                  }
                }}
              >
                <Link2 className="h-3.5 w-3.5" />
                {gmailStatus.status === 'RECONNECTION_REQUIRED' || gmailStatus.status === 'EXPIRED'
                  ? 'Reconnect Gmail'
                  : gmailStatus.status === 'CONNECTING'
                    ? 'Restart Connection'
                    : 'Connect Gmail'}
              </Button>
              <Link to="/settings?section=email" className="shrink-0 font-medium text-amber-300 underline">
                Gmail Settings
              </Link>
            </div>
          </div>
          {!gmailStatus.connected && (
            <div className="flex flex-wrap items-center gap-2 border-t border-amber-500/20 pt-2 text-[11px]">
              <span className="text-amber-200/80">Server OAuth Env:</span>
              <Badge tone={gmailStatus.clientIdConfigured ? 'success' : 'danger'}>
                CLIENT_ID: {gmailStatus.clientIdConfigured ? 'Configured' : 'Missing'}
              </Badge>
              <Badge tone={gmailStatus.clientSecretConfigured ? 'success' : 'danger'}>
                CLIENT_SECRET: {gmailStatus.clientSecretConfigured ? 'Configured' : 'Missing'}
              </Badge>
              <Badge tone={gmailStatus.redirectUriConfigured ? 'success' : gmailStatus.redirectUri ? 'warning' : 'danger'}>
                REDIRECT_URI: {gmailStatus.redirectUriConfigured ? 'Configured' : gmailStatus.redirectUri ? 'Fallback' : 'Missing'}
              </Badge>
              <Badge tone={(gmailStatus.tokenEncryptionKeyConfigured ?? gmailStatus.tokenEncryptionConfigured) ? 'success' : 'danger'}>
                TOKEN_KEY: {(gmailStatus.tokenEncryptionKeyConfigured ?? gmailStatus.tokenEncryptionConfigured) ? 'Configured' : 'Missing'}
              </Badge>
            </div>
          )}
        </div>
      )}

      {/* Unified Outreach Module Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/90 bg-[#0f1629] p-2">
        {[
          {
            key: 'queue',
            label: `Email Queue & Approvals (${pendingApprovalCount} pending)`,
            icon: Send,
          },
          {
            key: 'inbox',
            label: `Inbox & Replies (${unreadInboxCount} unread)`,
            icon: Inbox,
          },
          {
            key: 'followups',
            label: `Follow-ups (${dueFollowUpsCount} active)`,
            icon: CalendarClock,
          },
          {
            key: 'campaigns',
            label: `Campaigns (${campaigns.length})`,
            icon: Megaphone,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = hubTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => selectHubTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border border-cyan-500/35 bg-blue-600/20 text-cyan-300'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {hubTab === 'inbox' && <InboxPage embedded />}
      {hubTab === 'followups' && <FollowUpsPage embedded />}
      {hubTab === 'campaigns' && <CampaignsPage embedded />}

      {hubTab === 'queue' && (
        <>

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
        </>
      )}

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
