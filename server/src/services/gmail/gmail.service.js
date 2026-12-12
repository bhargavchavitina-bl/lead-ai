import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { decryptTokenString, encryptTokenString } from '../../utils/crypto.js';
import { recordActivity } from '../activity.service.js';

const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
].join(' ');

export const GMAIL_STATUS_LABELS = Object.freeze({
  DISCONNECTED: 'Not Connected',
  CONNECTING: 'Connecting',
  CONNECTED: 'Connected',
  EXPIRED: 'Token Expired',
  RECONNECTION_REQUIRED: 'Reconnection Required',
  ERROR: 'Connection Error',
});

export function isGmailOAuthConfigured() {
  return Boolean(env.gmailClientId && env.gmailClientSecret);
}

function resolveEffectiveGmailStatus(connection) {
  if (!connection) return 'DISCONNECTED';

  const now = Date.now();
  const hasAccess = Boolean(connection.encryptedAccessToken);
  const hasRefresh = Boolean(connection.encryptedRefreshToken);
  const expiresAtMs = connection.tokenExpiresAt ? connection.tokenExpiresAt.getTime() : 0;

  if (connection.status === 'CONNECTING') {
    if (connection.oauthStateExpiresAt && connection.oauthStateExpiresAt.getTime() > now) {
      return 'CONNECTING';
    }
    if (hasAccess && connection.email && hasRefresh) {
      return expiresAtMs > now ? 'CONNECTED' : 'EXPIRED';
    }
    return connection.lastError ? 'ERROR' : 'DISCONNECTED';
  }

  if (connection.status === 'CONNECTED') {
    if (!hasAccess || !connection.email) {
      return 'RECONNECTION_REQUIRED';
    }
    if (connection.tokenExpiresAt && expiresAtMs <= now) {
      return hasRefresh ? 'EXPIRED' : 'RECONNECTION_REQUIRED';
    }
    return 'CONNECTED';
  }

  if (connection.status === 'EXPIRED' && !hasRefresh) {
    return 'RECONNECTION_REQUIRED';
  }

  return connection.status || 'DISCONNECTED';
}

export function formatGmailStatus(connection) {
  const effectiveStatus = resolveEffectiveGmailStatus(connection);
  const gmailConnected =
    effectiveStatus === 'CONNECTED' &&
    Boolean(connection?.encryptedAccessToken) &&
    Boolean(connection?.email);
  return {
    configured: isGmailOAuthConfigured(),
    oauthCredentialsConfigured: isGmailOAuthConfigured(),
    clientIdConfigured: Boolean(env.gmailClientId),
    clientSecretConfigured: Boolean(env.gmailClientSecret),
    redirectUriConfigured: Boolean(env.gmailRedirectUriConfigured),
    tokenEncryptionConfigured: Boolean(env.tokenEncryptionKey),
    tokenEncryptionKeyConfigured: Boolean(env.tokenEncryptionKey),
    cronSecretConfigured: Boolean(env.cronSecret),
    redirectUri: env.gmailRedirectUri,
    requiredScopes: GMAIL_SCOPES.split(' '),
    connected: gmailConnected,
    gmailConnected,
    gmailAuthorized: Boolean(
      connection?.encryptedAccessToken &&
        connection?.email &&
        !['DISCONNECTED', 'CONNECTING'].includes(effectiveStatus)
    ),
    tokenValid: gmailConnected,
    status: effectiveStatus,
    statusLabel: GMAIL_STATUS_LABELS[effectiveStatus] || 'Not Connected',
    email: connection?.email || null,
    scope: connection?.scope || null,
    tokenExpiresAt: connection?.tokenExpiresAt || null,
    lastSyncedAt: connection?.lastSyncedAt || null,
    lastError: connection?.lastError || null,
    updatedAt: connection?.updatedAt || null,
  };
}

export async function getGmailConnectionStatus(userId, options = {}) {
  let connection = await prisma.gmailConnection.findUnique({ where: { userId } });
  const expiresSoon =
    Boolean(connection?.tokenExpiresAt) &&
    connection.tokenExpiresAt.getTime() <= Date.now() + 60 * 1000;

  // Keep long-lived sessions active when a valid refresh token is stored and credentials exist
  if (
    connection &&
    connection.encryptedRefreshToken &&
    (isGmailOAuthConfigured() || options.fetchImpl) &&
    ((connection.status === 'CONNECTED' && expiresSoon) ||
      (options.autoRefresh && connection.status === 'EXPIRED'))
  ) {
    try {
      const refreshed = await refreshAccessToken(connection, options.fetchImpl || fetch);
      connection = refreshed.connection;
    } catch {
      connection = await prisma.gmailConnection.findUnique({ where: { userId } });
    }
  }

  return formatGmailStatus(connection);
}

export async function createGmailAuthUrl(userId, options = {}) {
  if (!isGmailOAuthConfigured()) {
    throw new AppError(
      'Gmail OAuth credentials are not configured on the server. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI, and TOKEN_ENCRYPTION_KEY in server environment variables.',
      503,
      'GMAIL_NOT_CONFIGURED'
    );
  }

  const statePrefix = options.returnTo === '/outreach' ? 'outreach_' : 'settings_';
  const state = `${statePrefix}${crypto.randomBytes(24).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  const existing = await prisma.gmailConnection.findUnique({
    where: { userId },
    select: { status: true },
  });

  await prisma.gmailConnection.upsert({
    where: { userId },
    create: {
      userId,
      oauthState: state,
      oauthStateExpiresAt: expiresAt,
      status: 'CONNECTING',
    },
    update: {
      oauthState: state,
      oauthStateExpiresAt: expiresAt,
      lastError: null,
      ...(existing?.status === 'CONNECTED' ? {} : { status: 'CONNECTING' }),
    },
  });

  const params = new URLSearchParams({
    client_id: env.gmailClientId,
    redirect_uri: env.gmailRedirectUri,
    response_type: 'code',
    scope: GMAIL_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });

  return {
    authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    redirectUri: env.gmailRedirectUri,
    status: existing?.status === 'CONNECTED' ? 'CONNECTED' : 'CONNECTING',
  };
}

export async function handleGmailOAuthCallback({ code, state, oauthError }, deps = {}) {
  if (oauthError) {
    if (state) {
      const pending = await prisma.gmailConnection.findFirst({ where: { oauthState: state } });
      if (pending) {
        await prisma.gmailConnection.update({
          where: { id: pending.id },
          data: {
            status: oauthError === 'access_denied' && !pending.encryptedAccessToken ? 'DISCONNECTED' : 'ERROR',
            oauthState: null,
            oauthStateExpiresAt: null,
            lastError: `Google OAuth authorization was declined or failed (${oauthError}).`,
          },
        });
      }
    }
    throw new AppError(`Google OAuth declined: ${oauthError}`, 400, 'GMAIL_OAUTH_DECLINED');
  }
  if (!code || !state) {
    throw new AppError('Missing OAuth authorization code or state.', 400, 'INVALID_OAUTH_CALLBACK');
  }
  if (!isGmailOAuthConfigured() && !deps.allowMockConfig) {
    throw new AppError('Gmail OAuth credentials are missing on the server.', 503, 'GMAIL_NOT_CONFIGURED');
  }

  const connection = await prisma.gmailConnection.findFirst({
    where: { oauthState: state },
  });

  if (
    !connection ||
    !connection.oauthStateExpiresAt ||
    connection.oauthStateExpiresAt.getTime() < Date.now()
  ) {
    if (connection) {
      await prisma.gmailConnection.update({
        where: { id: connection.id },
        data: {
          status: connection.encryptedRefreshToken ? 'RECONNECTION_REQUIRED' : 'DISCONNECTED',
          oauthState: null,
          oauthStateExpiresAt: null,
          lastError: 'Gmail OAuth state expired before completion. Please try connecting again.',
        },
      });
    }
    throw new AppError(
      'Invalid or expired Gmail OAuth state. Please restart the connection.',
      400,
      'INVALID_OAUTH_STATE'
    );
  }

  const fetchFn = deps.fetchImpl || fetch;

  const tokenRes = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.gmailClientId || deps.clientId || '',
      client_secret: env.gmailClientSecret || deps.clientSecret || '',
      redirect_uri: env.gmailRedirectUri,
      grant_type: 'authorization_code',
    }).toString(),
  });

  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    const tokenErr =
      tokenData.error && tokenData.error_description
        ? `${tokenData.error}: ${tokenData.error_description}`
        : tokenData.error_description || tokenData.error || 'OAuth token exchange failed.';
    await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: 'ERROR',
        oauthState: null,
        oauthStateExpiresAt: null,
        lastError: tokenErr,
      },
    });
    throw new AppError(
      tokenErr || 'Failed to exchange Gmail authorization code.',
      502,
      'GMAIL_TOKEN_EXCHANGE_FAILED'
    );
  }

  const profileRes = await fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profileData = await profileRes.json().catch(() => ({}));
  const emailAddress = profileData.emailAddress || null;

  if (!profileRes.ok || !emailAddress) {
    const profileErr =
      profileData?.error?.message ||
      'Unable to verify connected Gmail profile. Ensure Gmail API is enabled and minimum scopes were granted.';
    await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: profileRes.status === 401 || profileRes.status === 403 ? 'RECONNECTION_REQUIRED' : 'ERROR',
        oauthState: null,
        oauthStateExpiresAt: null,
        lastError: profileErr,
      },
    });
    throw new AppError(profileErr, 502, 'GMAIL_PROFILE_FETCH_FAILED');
  }

  const expiresInSec = Number(tokenData.expires_in) || 3500;
  const tokenExpiresAt = new Date(Date.now() + expiresInSec * 1000);

  const encryptedAccessToken = encryptTokenString(tokenData.access_token);
  const encryptedRefreshToken = tokenData.refresh_token
    ? encryptTokenString(tokenData.refresh_token)
    : connection.encryptedRefreshToken;

  const updated = await prisma.gmailConnection.update({
    where: { id: connection.id },
    data: {
      email: emailAddress,
      encryptedAccessToken,
      encryptedRefreshToken,
      tokenExpiresAt,
      scope: tokenData.scope || GMAIL_SCOPES,
      status: 'CONNECTED',
      oauthState: null,
      oauthStateExpiresAt: null,
      lastError: null,
      lastHistoryId: profileData.historyId ? String(profileData.historyId) : connection.lastHistoryId,
    },
  });

  await recordActivity({
    userId: connection.userId,
    action: 'Gmail connected',
    description: `Connected Gmail account ${emailAddress} via OAuth 2.0.`,
    entityType: 'GmailConnection',
    entityId: updated.id,
    status: 'SUCCESS',
    agentName: 'Gmail OAuth Integration',
  });

  return formatGmailStatus(updated);
}

async function refreshAccessToken(connection, fetchFn) {
  const refreshToken = decryptTokenString(connection.encryptedRefreshToken);
  if (!refreshToken) {
    await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: 'RECONNECTION_REQUIRED',
        encryptedAccessToken: null,
        lastError:
          'Gmail authorization expired and no refresh token is available. Please reconnect Gmail.',
      },
    });
    throw new AppError(
      'Gmail session requires reconnection. Please reconnect your Gmail account in Settings.',
      401,
      'GMAIL_RECONNECTION_REQUIRED'
    );
  }

  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: env.gmailClientId,
      client_secret: env.gmailClientSecret,
      grant_type: 'refresh_token',
    }).toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const errCode = String(data.error || '').toLowerCase();
    const revoked = errCode === 'invalid_grant' || errCode === 'unauthorized_client';
    const nextStatus = revoked ? 'RECONNECTION_REQUIRED' : res.status >= 500 ? 'ERROR' : 'EXPIRED';
    const errMsg = data.error
      ? data.error_description && data.error_description !== 'Bad Request'
        ? `${data.error}: ${data.error_description}`
        : `${data.error} (${data.error_description || 'Refresh token rejected or expired'})`
      : data.error_description || 'Refresh token rejected or expired.';

    await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: nextStatus,
        ...(revoked ? { encryptedAccessToken: null, encryptedRefreshToken: null } : {}),
        lastError: errMsg,
      },
    });
    throw new AppError(
      revoked
        ? 'Gmail permissions were revoked or expired. Please reconnect Gmail in Settings.'
        : 'Gmail token expired or could not be refreshed. Please verify or reconnect Gmail.',
      401,
      revoked ? 'GMAIL_RECONNECTION_REQUIRED' : 'GMAIL_AUTH_EXPIRED'
    );
  }

  const expiresInSec = Number(data.expires_in) || 3500;
  const updated = await prisma.gmailConnection.update({
    where: { id: connection.id },
    data: {
      encryptedAccessToken: encryptTokenString(data.access_token),
      ...(data.refresh_token ? { encryptedRefreshToken: encryptTokenString(data.refresh_token) } : {}),
      tokenExpiresAt: new Date(Date.now() + expiresInSec * 1000),
      status: 'CONNECTED',
      lastError: null,
    },
  });

  return { accessToken: data.access_token, connection: updated };
}

async function getValidAccessToken(userId, deps = {}) {
  const connection = await prisma.gmailConnection.findUnique({ where: { userId } });
  if (!connection || connection.status === 'DISCONNECTED') {
    throw new AppError(
      'Gmail account is not connected. Connect Gmail in Settings before sending or syncing.',
      400,
      'GMAIL_NOT_CONNECTED'
    );
  }
  if (connection.status === 'RECONNECTION_REQUIRED') {
    throw new AppError(
      'Gmail requires reconnection because authorization was revoked or expired.',
      401,
      'GMAIL_RECONNECTION_REQUIRED'
    );
  }
  if (connection.status === 'ERROR' && !connection.encryptedRefreshToken) {
    throw new AppError(
      connection.lastError || 'Gmail connection is in an error state. Please reconnect Gmail in Settings.',
      400,
      'GMAIL_CONNECTION_ERROR'
    );
  }
  if (!connection.encryptedAccessToken && !connection.encryptedRefreshToken) {
    throw new AppError(
      'Gmail account is not connected. Connect Gmail in Settings before sending or syncing.',
      400,
      'GMAIL_NOT_CONNECTED'
    );
  }

  const fetchFn = deps.fetchImpl || fetch;
  const expiresSoon =
    !connection.tokenExpiresAt || connection.tokenExpiresAt.getTime() <= Date.now() + 60 * 1000;

  if (connection.status === 'EXPIRED' || expiresSoon) {
    return refreshAccessToken(connection, fetchFn);
  }

  const accessToken = decryptTokenString(connection.encryptedAccessToken);
  if (!accessToken) {
    return refreshAccessToken(connection, fetchFn);
  }

  return { accessToken, connection };
}

/**
 * Verify live Gmail API connectivity via users/me/profile and refresh tokens when needed.
 */
export async function verifyGmailConnection(userId, deps = {}) {
  const fetchFn = deps.fetchImpl || fetch;
  let { accessToken, connection } = await getValidAccessToken(userId, deps);

  let res = await fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    const refreshed = await refreshAccessToken(connection, fetchFn);
    accessToken = refreshed.accessToken;
    connection = refreshed.connection;
    res = await fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }

  const profileData = await res.json().catch(() => ({}));
  if (!res.ok || !profileData.emailAddress) {
    const requiresReconnect = res.status === 401 || res.status === 403;
    const errMsg =
      profileData?.error?.message || `Gmail verification failed (HTTP ${res.status}).`;
    const updated = await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: requiresReconnect ? 'RECONNECTION_REQUIRED' : 'ERROR',
        lastError: errMsg,
      },
    });
    return formatGmailStatus(updated);
  }

  const updated = await prisma.gmailConnection.update({
    where: { id: connection.id },
    data: {
      email: profileData.emailAddress,
      lastHistoryId: profileData.historyId ? String(profileData.historyId) : connection.lastHistoryId,
      status: 'CONNECTED',
      lastError: null,
    },
  });

  return formatGmailStatus(updated);
}

function encodeRfc2047(text) {
  return `=?UTF-8?B?${Buffer.from(String(text || ''), 'utf8').toString('base64')}?=`;
}

function buildMimeEmail({ from, to, subject, body, replyTo }) {
  const headers = [
    ...(from ? [`From: ${from}`] : []),
    `To: ${to}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: ${encodeRfc2047(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  const raw = `${headers.join('\r\n')}\r\n\r\n${String(body || '').replace(/\r?\n/g, '\r\n')}`;
  return Buffer.from(raw, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Send an approved email via the authenticated user's Gmail OAuth connection.
 */
export async function sendGmailEmail(
  userId,
  { to, subject, body, threadId = null, replyTo = null },
  deps = {}
) {
  const fetchFn = deps.fetchImpl || fetch;
  let { accessToken, connection } = await getValidAccessToken(userId, deps);
  const raw = buildMimeEmail({
    from: connection.email,
    to,
    subject,
    body,
    replyTo: replyTo || connection.email,
  });

  const payload = { raw, ...(threadId ? { threadId } : {}) };

  let attempt = 0;
  let refreshedOnce = false;
  while (attempt < 2) {
    attempt += 1;
    const res = await fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401 && !refreshedOnce) {
      refreshedOnce = true;
      const refreshed = await refreshAccessToken(connection, fetchFn);
      accessToken = refreshed.accessToken;
      connection = refreshed.connection;
      continue;
    }

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.id) {
      return {
        gmailMessageId: String(data.id),
        gmailThreadId: data.threadId ? String(data.threadId) : threadId,
        sentAt: new Date(),
        senderEmail: connection.email,
      };
    }

    if (res.status >= 500 && attempt < 2) {
      await new Promise((r) => setTimeout(r, 300));
      continue;
    }

    const errMsg = data?.error?.message || `Gmail API rejected message send (HTTP ${res.status}).`;
    if (res.status === 401 || res.status === 403) {
      await prisma.gmailConnection.update({
        where: { id: connection.id },
        data: { status: 'RECONNECTION_REQUIRED', lastError: errMsg },
      });
    }
    throw new AppError(errMsg, res.status >= 500 ? 502 : 400, 'GMAIL_SEND_FAILED');
  }
}

function decodeBase64Url(input) {
  if (!input) return '';
  const norm = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(norm, 'base64').toString('utf8');
}

function extractMessageText(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const nested = extractMessageText(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, ' ').trim();
  }
  return '';
}

function headerValue(headers = [], name) {
  const found = headers.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return found?.value || '';
}

function extractEmailAddressOnly(raw = '') {
  const match = String(raw || '').match(/<([^>]+)>/);
  return (match ? match[1] : String(raw || '')).trim().toLowerCase();
}

/**
 * Fetch new inbound messages for tracked Gmail threads belonging to the user.
 */
export async function fetchGmailThreadReplies(userId, threadIds = [], deps = {}) {
  const uniqueThreads = Array.from(new Set(threadIds.filter(Boolean))).slice(0, 50);
  if (uniqueThreads.length === 0) return { emailAddress: null, messages: [] };

  const fetchFn = deps.fetchImpl || fetch;
  let { accessToken, connection } = await getValidAccessToken(userId, deps);
  const myEmail = (connection.email || '').toLowerCase();
  const collected = [];
  let refreshedOnce = false;
  let successfulThreads = 0;
  let notFoundThreads = 0;

  for (const threadId of uniqueThreads) {
    let res = await fetchFn(
      `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(threadId)}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (res.status === 401 && !refreshedOnce) {
      refreshedOnce = true;
      const refreshed = await refreshAccessToken(connection, fetchFn);
      accessToken = refreshed.accessToken;
      connection = refreshed.connection;
      res = await fetchFn(
        `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(threadId)}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
    }

    if (res.status === 401 || res.status === 403) {
      const errData = await res.json().catch(() => ({}));
      const errMsg =
        errData?.error?.message ||
        `Gmail API rejected inbox thread access (HTTP ${res.status}). Reconnect Gmail with readonly permission.`;
      await prisma.gmailConnection.update({
        where: { id: connection.id },
        data: {
          status: 'RECONNECTION_REQUIRED',
          lastError: errMsg,
        },
      });
      throw new AppError(errMsg, 401, 'GMAIL_RECONNECTION_REQUIRED');
    }

    if (res.status === 404) {
      notFoundThreads += 1;
      continue;
    }

    if (!res.ok) {
      continue;
    }

    successfulThreads += 1;
    const threadData = await res.json().catch(() => ({}));
    const threadMessages = Array.isArray(threadData.messages) ? threadData.messages : [];

    for (const msg of threadMessages) {
      const labelIds = Array.isArray(msg.labelIds) ? msg.labelIds : [];
      if (labelIds.includes('DRAFT')) {
        continue;
      }

      const headers = msg.payload?.headers || [];
      const fromRaw = headerValue(headers, 'From');
      const fromEmail = extractEmailAddressOnly(fromRaw);
      const subject = headerValue(headers, 'Subject');
      const fromLower = fromRaw.toLowerCase();

      if (myEmail && (fromEmail === myEmail || fromLower.includes(myEmail))) {
        continue;
      }

      const body = extractMessageText(msg.payload) || msg.snippet || '';
      const isBounce =
        fromLower.includes('mailer-daemon') ||
        fromLower.includes('postmaster') ||
        /delivery status notification|undeliverable|address not found|mailbox unavailable/i.test(
          `${subject}\n${body}`
        );

      collected.push({
        gmailThreadId: String(threadId),
        gmailMessageId: String(msg.id),
        from: fromRaw,
        subject,
        body: body.trim(),
        internalDate: msg.internalDate ? new Date(Number(msg.internalDate)) : new Date(),
        isBounce,
      });
    }
  }

  if (successfulThreads === 0 && notFoundThreads === 0 && uniqueThreads.length > 0) {
    await prisma.gmailConnection.update({
      where: { userId },
      data: {
        status: 'ERROR',
        lastError: 'Unable to fetch tracked Gmail threads from Google Gmail API.',
      },
    });
    throw new AppError('Unable to fetch tracked Gmail threads from Gmail API.', 502, 'GMAIL_SYNC_FAILED');
  }

  await prisma.gmailConnection.update({
    where: { userId },
    data: { lastSyncedAt: new Date(), status: 'CONNECTED', lastError: null },
  });

  return {
    emailAddress: connection.email,
    messages: collected,
  };
}

export async function disconnectGmailAccount(userId, deps = {}) {
  const existing = await prisma.gmailConnection.findUnique({ where: { userId } });
  if (!existing) {
    return formatGmailStatus(null);
  }

  const fetchFn = deps.fetchImpl || fetch;
  const token =
    decryptTokenString(existing.encryptedRefreshToken) ||
    decryptTokenString(existing.encryptedAccessToken);

  if (token) {
    try {
      await fetchFn(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
        method: 'POST',
      });
    } catch {
      // Non-fatal: always purge stored tokens locally even if Google revoke fails
    }
  }

  const updated = await prisma.gmailConnection.update({
    where: { userId },
    data: {
      email: null,
      encryptedAccessToken: null,
      encryptedRefreshToken: null,
      tokenExpiresAt: null,
      scope: null,
      status: 'DISCONNECTED',
      oauthState: null,
      oauthStateExpiresAt: null,
      lastError: null,
    },
  });

  await recordActivity({
    userId,
    action: 'Gmail disconnected',
    description: 'Disconnected Gmail OAuth account and purged encrypted tokens.',
    entityType: 'GmailConnection',
    entityId: updated.id,
    status: 'WARNING',
    agentName: 'Gmail OAuth Integration',
  });

  return formatGmailStatus(updated);
}
