import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { decryptTokenString, encryptTokenString } from '../../utils/crypto.js';
import { recordActivity } from '../activity.service.js';

const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

export function isGmailOAuthConfigured() {
  return Boolean(env.gmailClientId && env.gmailClientSecret);
}

export function formatGmailStatus(connection) {
  return {
    configured: isGmailOAuthConfigured(),
    redirectUri: env.gmailRedirectUri,
    connected: connection?.status === 'CONNECTED' && Boolean(connection?.encryptedAccessToken),
    status: connection?.status || 'DISCONNECTED',
    email: connection?.email || null,
    scope: connection?.scope || null,
    tokenExpiresAt: connection?.tokenExpiresAt || null,
    lastSyncedAt: connection?.lastSyncedAt || null,
    lastError: connection?.lastError || null,
    updatedAt: connection?.updatedAt || null,
  };
}

export async function getGmailConnectionStatus(userId) {
  const connection = await prisma.gmailConnection.findUnique({ where: { userId } });
  return formatGmailStatus(connection);
}

export async function createGmailAuthUrl(userId) {
  if (!isGmailOAuthConfigured()) {
    throw new AppError(
      'Gmail OAuth credentials are not configured yet. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, and GMAIL_REDIRECT_URI in server/.env.',
      503,
      'GMAIL_NOT_CONFIGURED'
    );
  }

  const state = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.gmailConnection.upsert({
    where: { userId },
    create: {
      userId,
      oauthState: state,
      oauthStateExpiresAt: expiresAt,
      status: 'DISCONNECTED',
    },
    update: {
      oauthState: state,
      oauthStateExpiresAt: expiresAt,
      lastError: null,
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
  };
}

export async function handleGmailOAuthCallback({ code, state, oauthError }, deps = {}) {
  if (oauthError) {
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
    await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: 'ERROR',
        oauthState: null,
        oauthStateExpiresAt: null,
        lastError: tokenData.error_description || tokenData.error || 'OAuth token exchange failed.',
      },
    });
    throw new AppError(
      tokenData.error_description || 'Failed to exchange Gmail authorization code.',
      502,
      'GMAIL_TOKEN_EXCHANGE_FAILED'
    );
  }

  const profileRes = await fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profileData = await profileRes.json().catch(() => ({}));
  const emailAddress = profileData.emailAddress || null;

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
    description: `Connected Gmail account ${emailAddress || '(verified OAuth)'} via OAuth 2.0.`,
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
        status: 'EXPIRED',
        lastError: 'Gmail authorization expired and no refresh token is available. Please reconnect Gmail.',
      },
    });
    throw new AppError(
      'Gmail session expired. Please reconnect your Gmail account in Settings.',
      401,
      'GMAIL_AUTH_EXPIRED'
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
    await prisma.gmailConnection.update({
      where: { id: connection.id },
      data: {
        status: 'EXPIRED',
        lastError: data.error_description || data.error || 'Refresh token rejected or revoked.',
      },
    });
    throw new AppError(
      'Gmail authorization expired or was revoked. Please reconnect Gmail in Settings.',
      401,
      'GMAIL_AUTH_EXPIRED'
    );
  }

  const expiresInSec = Number(data.expires_in) || 3500;
  const updated = await prisma.gmailConnection.update({
    where: { id: connection.id },
    data: {
      encryptedAccessToken: encryptTokenString(data.access_token),
      tokenExpiresAt: new Date(Date.now() + expiresInSec * 1000),
      status: 'CONNECTED',
      lastError: null,
    },
  });

  return { accessToken: data.access_token, connection: updated };
}

async function getValidAccessToken(userId, deps = {}) {
  const connection = await prisma.gmailConnection.findUnique({ where: { userId } });
  if (!connection || connection.status === 'DISCONNECTED' || !connection.encryptedAccessToken) {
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

/**
 * Fetch new inbound messages for tracked Gmail threads belonging to the user.
 */
export async function fetchGmailThreadReplies(userId, threadIds = [], deps = {}) {
  const uniqueThreads = Array.from(new Set(threadIds.filter(Boolean))).slice(0, 25);
  if (uniqueThreads.length === 0) return { emailAddress: null, messages: [] };

  const fetchFn = deps.fetchImpl || fetch;
  const { accessToken, connection } = await getValidAccessToken(userId, deps);
  const myEmail = (connection.email || '').toLowerCase();
  const collected = [];

  for (const threadId of uniqueThreads) {
    const res = await fetchFn(
      `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(threadId)}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) continue;
    const threadData = await res.json().catch(() => ({}));
    const threadMessages = Array.isArray(threadData.messages) ? threadData.messages : [];

    for (const msg of threadMessages) {
      const headers = msg.payload?.headers || [];
      const fromRaw = headerValue(headers, 'From');
      const subject = headerValue(headers, 'Subject');
      const fromLower = fromRaw.toLowerCase();

      if (myEmail && fromLower.includes(myEmail)) {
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

  await prisma.gmailConnection.update({
    where: { userId },
    data: { lastSyncedAt: new Date(), lastError: null },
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
