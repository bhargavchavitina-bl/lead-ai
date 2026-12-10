export const GMAIL_STATUS_META = {
  DISCONNECTED: {
    label: 'Not Connected',
    tone: 'warning',
    canReconnect: true,
    summary: 'Connect your Gmail account via OAuth 2.0 in Settings to enable approved sending and live thread sync.',
  },
  CONNECTING: {
    label: 'Connecting',
    tone: 'info',
    canReconnect: true,
    summary: 'Waiting for Google OAuth consent callback to complete.',
  },
  CONNECTED: {
    label: 'Connected',
    tone: 'success',
    canReconnect: false,
    summary: 'Live Gmail OAuth 2.0 session active. Only explicitly approved emails are dispatched.',
  },
  EXPIRED: {
    label: 'Token Expired',
    tone: 'warning',
    canReconnect: true,
    summary: 'Your Gmail access token expired. Verify session to refresh automatically or reconnect in Settings.',
  },
  RECONNECTION_REQUIRED: {
    label: 'Reconnection Required',
    tone: 'danger',
    canReconnect: true,
    summary: 'Gmail permissions were revoked or the refresh token expired. Reconnect Gmail in Settings.',
  },
  ERROR: {
    label: 'Connection Error',
    tone: 'danger',
    canReconnect: true,
    summary: 'The last Gmail OAuth or sync attempt returned an error. Review details and reconnect in Settings.',
  },
};

export function getGmailStatusMeta(gmailStatus = {}) {
  const key = gmailStatus?.connected
    ? 'CONNECTED'
    : gmailStatus?.status || 'DISCONNECTED';
  return {
    key,
    ...(GMAIL_STATUS_META[key] || GMAIL_STATUS_META.DISCONNECTED),
  };
}
