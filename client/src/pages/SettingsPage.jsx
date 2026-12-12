import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  CheckCircle2,
  Cpu,
  Link2,
  Mail,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  Sliders,
  Unlink,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ActivityPage } from './ActivityPage.jsx';
import { IcpConfigPage } from './IcpConfigPage.jsx';
import { SystemHealthPage } from './SystemHealthPage.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Input, Textarea } from '../components/ui/Input.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { useHealthCheck } from '../hooks/useHealthCheck.js';
import { getGmailStatusMeta } from '../utils/gmailStatus.js';

const SECTIONS = [
  { key: 'general', label: 'General', icon: Sliders },
  { key: 'business-profile', label: 'Business Profile & ICP', icon: Building2 },
  { key: 'email', label: 'Email (Gmail)', icon: Mail },
  { key: 'agent', label: 'AI Agent', icon: Cpu },
  { key: 'ai', label: 'AI (Gemini)', icon: Bot },
  { key: 'limits', label: 'Limits & Permissions', icon: ShieldAlert },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'activity', label: 'Activity Logs', icon: Activity },
  { key: 'system', label: 'System Health', icon: Server },
];

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
      <div>
        <p className="text-xs font-medium text-slate-200">{label}</p>
        {description && <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-700 bg-[#080d1a] accent-cyan-500"
      />
    </label>
  );
}

export function SettingsPage({ initialSection = null }) {
  const {
    settings,
    gmailStatus,
    startGmailConnect,
    verifyGmailConnection,
    disconnectGmail,
    refreshGmailStatus,
    updateSettingsSection,
    refreshAll,
    notify,
  } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();
  const health = useHealthCheck();
  const geminiConfigured = Boolean(health.data?.geminiConfigured);
  const backendModel = health.data?.geminiModel || 'gemini-3.5-flash-lite';
  const searchProvider = health.data?.searchProvider || 'none';
  const gmailMeta = getGmailStatusMeta(gmailStatus);
  const sectionParamRaw = searchParams.get('section');
  const normalizeSectionParam = (raw) => {
    if (raw === 'icp' || raw === 'business') return 'business-profile';
    return raw;
  };
  const resolvedInitialSection =
    initialSection ||
    normalizeSectionParam(sectionParamRaw) ||
    'general';
  const [activeSection, setActiveSection] = useState(resolvedInitialSection);
  const [formState, setFormState] = useState(settings);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [callbackError, setCallbackError] = useState('');

  useEffect(() => {
    setFormState(settings);
  }, [settings]);

  useEffect(() => {
    const sectionParam = searchParams.get('section');
    const gmailParam = searchParams.get('gmail');
    const reasonParam = searchParams.get('reason');
    if (initialSection) {
      setActiveSection(initialSection);
    } else if (sectionParam) {
      setActiveSection(normalizeSectionParam(sectionParam));
    }
    if (gmailParam === 'connected') {
      setCallbackError('');
      refreshGmailStatus(true);
      notify('Gmail Connected', 'Google OAuth 2.0 tokens encrypted and stored.', 'success');
      setSearchParams({ section: 'email' });
    } else if (gmailParam === 'error') {
      const msg = reasonParam || 'OAuth authorization could not be completed.';
      setCallbackError(msg);
      refreshGmailStatus();
      notify('Gmail Connection Failed', msg, 'warning');
      setSearchParams({ section: 'email' });
    }
  }, [initialSection, searchParams, refreshGmailStatus, notify, setSearchParams]);

  const updateField = (section, field, value) => {
    setFormState((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleSave = (section) => {
    updateSettingsSection(section, formState[section]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage workspace preferences, autonomy boundaries, safety limits, and integration readiness in PostgreSQL."
        demoLabel="Persisted to PostgreSQL"
        actions={
          <>
            <Link to="/settings?section=system">
              <Button variant="outline">
                <Server className="h-3.5 w-3.5 text-cyan-400" />
                Backend Health Check
              </Button>
            </Link>
            <Button variant="ghost" onClick={() => refreshAll()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Workspace
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Section Tabs */}
        <div className="space-y-1 lg:col-span-3">
          <div className="rounded-lg border border-slate-800/90 bg-[#0f1629] p-2 space-y-1">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.key;
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setActiveSection(sec.key)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border border-cyan-500/30 bg-blue-600/20 text-cyan-300'
                      : 'border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {sec.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section Content */}
        <div className="lg:col-span-9">
          {activeSection === 'general' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>General Settings</CardTitle>
                  <CardDescription>Workspace identity, operator profile, and formatting defaults</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Workspace Name"
                    value={formState.general.workspaceName}
                    onChange={(e) => updateField('general', 'workspaceName', e.target.value)}
                  />
                  <Input
                    label="User Profile Name"
                    value={formState.general.userName}
                    onChange={(e) => updateField('general', 'userName', e.target.value)}
                  />
                  <Input
                    label="User Email (Demo)"
                    value={formState.general.userEmail}
                    onChange={(e) => updateField('general', 'userEmail', e.target.value)}
                  />
                  <Input
                    label="Role"
                    value={formState.general.userRole}
                    onChange={(e) => updateField('general', 'userRole', e.target.value)}
                  />
                  <Select
                    label="Timezone"
                    value={formState.general.timezone}
                    onChange={(e) => updateField('general', 'timezone', e.target.value)}
                    options={['America/Chicago', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'UTC']}
                  />
                  <Select
                    label="Date Format"
                    value={formState.general.dateFormat}
                    onChange={(e) => updateField('general', 'dateFormat', e.target.value)}
                    options={['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY']}
                  />
                </div>
                <div className="flex justify-end">
                  <Button variant="primary" onClick={() => handleSave('general')}>
                    <Save className="h-3.5 w-3.5" />
                    Save General Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === 'agent' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Agent Default Settings</CardTitle>
                  <CardDescription>Default bounded autonomy mode and human escalation triggers</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select
                  label="Default Autonomy Policy"
                  value={formState.agent.defaultAutonomyMode}
                  onChange={(e) => updateField('agent', 'defaultAutonomyMode', e.target.value)}
                  options={[
                    'Bounded (Human Approval on Send)',
                    'Draft Only (Supervised)',
                    'Full Bounded Autonomy (Phase 8)',
                  ]}
                />
                <Input
                  label="Max Concurrent Simulated Tasks"
                  type="number"
                  min={1}
                  max={10}
                  value={formState.agent.maxConcurrentTasks}
                  onChange={(e) => updateField('agent', 'maxConcurrentTasks', Number(e.target.value))}
                />
                <ToggleRow
                  label="Require Human Approval Before Sending"
                  description="Hold AI-generated outreach drafts in Pending Approval before dispatch"
                  checked={formState.agent.requireApprovalBeforeSend}
                  onChange={(v) => updateField('agent', 'requireApprovalBeforeSend', v)}
                />
                <ToggleRow
                  label="Pause on Unclear Reply Classification"
                  description="Automatically pause follow-ups when an inbound reply needs human review"
                  checked={formState.agent.pauseOnUnknownReply}
                  onChange={(v) => updateField('agent', 'pauseOnUnknownReply', v)}
                />
                <div className="flex justify-end">
                  <Button variant="primary" onClick={() => handleSave('agent')}>
                    <Save className="h-3.5 w-3.5" />
                    Save Agent Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === 'email' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Email &amp; Gmail OAuth 2.0 Integration</CardTitle>
                  <CardDescription>
                    Securely connect Gmail via OAuth 2.0 for explicit-approval outreach dispatch and live reply sync
                  </CardDescription>
                </div>
                <Badge tone={gmailMeta.tone}>
                  {gmailStatus.connected && gmailStatus.email
                    ? `${gmailMeta.label} (${gmailStatus.email})`
                    : gmailMeta.label}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                {gmailStatus.connected ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <div>
                        <p className="font-semibold">
                          Connected as {gmailStatus.email}
                        </p>
                        <p className="mt-0.5 text-emerald-200/80">
                          OAuth access &amp; refresh tokens are encrypted at rest (AES-256-GCM) on the backend and never exposed to client code.
                        </p>
                        <p className="mt-1 text-[11px] text-emerald-200/75">
                          Last synced: {gmailStatus.lastSyncedAt ? new Date(gmailStatus.lastSyncedAt).toLocaleString() : 'Pending first poll'} &middot; Scopes: {(gmailStatus.requiredScopes || []).map((s) => s.split('/').pop()).join(', ')}
                        </p>
                      </div>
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
                        Disconnect Gmail
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                        <div>
                          <p className="font-semibold">
                            {!gmailStatus.configured
                              ? 'Server OAuth Credentials Not Configured'
                              : `Gmail Status: ${gmailMeta.label}`}
                          </p>
                          <p className="mt-0.5 text-amber-200/85">
                            {!gmailStatus.configured
                              ? 'Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI, and TOKEN_ENCRYPTION_KEY in your backend hosting environment variables (e.g., Vercel Project Settings) and Google Cloud Console.'
                              : gmailMeta.summary}
                          </p>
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
                              await startGmailConnect();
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
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 rounded-md border border-amber-500/20 bg-[#0b1120]/70 p-2.5 text-[11px] sm:grid-cols-2">
                      <div className="flex items-center justify-between gap-2">
                        <code className="text-slate-300">GMAIL_CLIENT_ID</code>
                        <Badge tone={gmailStatus.clientIdConfigured ? 'success' : 'danger'}>
                          {gmailStatus.clientIdConfigured ? 'Configured' : 'Missing'}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <code className="text-slate-300">GMAIL_CLIENT_SECRET</code>
                        <Badge tone={gmailStatus.clientSecretConfigured ? 'success' : 'danger'}>
                          {gmailStatus.clientSecretConfigured ? 'Configured' : 'Missing'}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <code className="text-slate-300">GMAIL_REDIRECT_URI</code>
                        <Badge tone={gmailStatus.redirectUriConfigured ? 'success' : gmailStatus.redirectUri ? 'warning' : 'danger'}>
                          {gmailStatus.redirectUriConfigured
                            ? 'Configured'
                            : gmailStatus.redirectUri
                              ? 'Fallback'
                              : 'Missing'}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <code className="text-slate-300">TOKEN_ENCRYPTION_KEY</code>
                        <Badge tone={(gmailStatus.tokenEncryptionKeyConfigured ?? gmailStatus.tokenEncryptionConfigured) ? 'success' : 'danger'}>
                          {(gmailStatus.tokenEncryptionKeyConfigured ?? gmailStatus.tokenEncryptionConfigured) ? 'Configured' : 'Missing'}
                        </Badge>
                      </div>
                    </div>
                    {gmailStatus.redirectUri && (
                      <p className="text-[11px] text-amber-200/75">
                        Authorized Redirect URI (must match Google Cloud Console &amp; Backend):{' '}
                        <code>{gmailStatus.redirectUri}</code>
                      </p>
                    )}
                    {(callbackError || gmailStatus.lastError) && (
                      <p className="text-[11px] text-rose-300">
                        Details: {callbackError || gmailStatus.lastError}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Sender Display Name"
                    value={formState.email.senderName}
                    onChange={(e) => updateField('email', 'senderName', e.target.value)}
                  />
                  <Input
                    label="Connected / Sender Email"
                    value={gmailStatus.email || formState.email.senderAddress}
                    onChange={(e) => updateField('email', 'senderAddress', e.target.value)}
                  />
                  <Input
                    label="Reply-To Address"
                    value={formState.email.replyToAddress}
                    onChange={(e) => updateField('email', 'replyToAddress', e.target.value)}
                  />
                </div>
                <Textarea
                  label="Email Signature"
                  rows={3}
                  value={formState.email.signature}
                  onChange={(e) => updateField('email', 'signature', e.target.value)}
                />
                <div className="flex justify-end">
                  <Button variant="primary" onClick={() => handleSave('email')}>
                    <Save className="h-3.5 w-3.5" />
                    Save Email Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === 'ai' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>AI &amp; Gemini Settings</CardTitle>
                  <CardDescription>Server-side Gemini research and search integration status</CardDescription>
                </div>
                <Badge tone={geminiConfigured ? 'success' : 'danger'}>
                  {geminiConfigured ? `Active (${backendModel})` : 'Not Configured Yet'}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div
                  className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-xs ${
                    geminiConfigured
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  <AlertTriangle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      geminiConfigured ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  />
                  <div>
                    <p className="font-semibold">
                      {geminiConfigured
                        ? `Gemini Backend Connected (${backendModel})`
                        : 'Gemini Integration Not Configured'}
                    </p>
                    <p className="mt-0.5 opacity-90">
                      Google Gemini API keys remain strictly inside backend <code>server/.env</code>. Active search provider: <code>{searchProvider}</code>.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Select
                    label="Target Model Preference"
                    value={formState.ai.preferredModel}
                    onChange={(e) => updateField('ai', 'preferredModel', e.target.value)}
                    options={[
                      'gemini-3.5-flash-lite',
                      'gemini-3.5-flash',
                      'gemini-3.8-flash',
                    ]}
                  />
                  <Input
                    label="Reasoning Temperature"
                    value={formState.ai.temperature}
                    onChange={(e) => updateField('ai', 'temperature', e.target.value)}
                  />
                  <Input
                    label="Max Output Tokens"
                    value={formState.ai.maxOutputTokens}
                    onChange={(e) => updateField('ai', 'maxOutputTokens', e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <Button variant="primary" onClick={() => handleSave('ai')}>
                    <Save className="h-3.5 w-3.5" />
                    Save AI Preferences
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === 'limits' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Limits &amp; Permissions</CardTitle>
                  <CardDescription>Safety quotas governing autonomous lead discovery and outreach</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Daily Email Limit"
                    type="number"
                    value={formState.limits.dailyEmailLimit}
                    onChange={(e) => updateField('limits', 'dailyEmailLimit', Number(e.target.value))}
                  />
                  <Input
                    label="Daily Lead Discovery Limit"
                    type="number"
                    value={formState.limits.dailyLeadLimit}
                    onChange={(e) => updateField('limits', 'dailyLeadLimit', Number(e.target.value))}
                  />
                  <Input
                    label="Max Follow-ups Per Lead"
                    type="number"
                    value={formState.limits.maxFollowUpsPerLead}
                    onChange={(e) => updateField('limits', 'maxFollowUpsPerLead', Number(e.target.value))}
                  />
                  <Input
                    label="Max Agent Actions / Hour"
                    type="number"
                    value={formState.limits.maxAgentActionsPerHour}
                    onChange={(e) => updateField('limits', 'maxAgentActionsPerHour', Number(e.target.value))}
                  />
                </div>
                <ToggleRow
                  label="Require Approval Above Daily Threshold"
                  description="Require operator confirmation if outreach volume exceeds 80% of daily ceiling"
                  checked={formState.limits.requireApprovalOverThreshold}
                  onChange={(v) => updateField('limits', 'requireApprovalOverThreshold', v)}
                />
                <div className="flex justify-end">
                  <Button variant="primary" onClick={() => handleSave('limits')}>
                    <Save className="h-3.5 w-3.5" />
                    Save Limits &amp; Permissions
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === 'business-profile' && <IcpConfigPage embedded />}

          {activeSection === 'activity' && <ActivityPage embedded />}

          {activeSection === 'system' && <SystemHealthPage embedded />}

          {activeSection === 'notifications' && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Notification Preferences</CardTitle>
                  <CardDescription>Choose which simulated agent and prospect events trigger alerts</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <ToggleRow
                  label="Interested Lead Alerts"
                  description="Notify immediately when a reply is classified Interested or Meeting Request"
                  checked={formState.notifications.interestedLead}
                  onChange={(v) => updateField('notifications', 'interestedLead', v)}
                />
                <ToggleRow
                  label="All Reply Notifications"
                  description="Notify whenever any simulated inbound reply arrives in Inbox"
                  checked={formState.notifications.replyReceived}
                  onChange={(v) => updateField('notifications', 'replyReceived', v)}
                />
                <ToggleRow
                  label="Error & Safety Escalations"
                  description="Alert when simulated tasks fail or hit permission boundaries"
                  checked={formState.notifications.errorAlert}
                  onChange={(v) => updateField('notifications', 'errorAlert', v)}
                />
                <ToggleRow
                  label="Agent Completion Summaries"
                  description="Notify when an agent campaign loop finishes or pauses"
                  checked={formState.notifications.agentCompleted}
                  onChange={(v) => updateField('notifications', 'agentCompleted', v)}
                />
                <div className="flex justify-end pt-2">
                  <Button variant="primary" onClick={() => handleSave('notifications')}>
                    <Save className="h-3.5 w-3.5" />
                    Save Notification Rules
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
