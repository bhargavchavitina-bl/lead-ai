import { env } from '../config/env.js';
import { isOriginAllowed } from '../config/cors.js';
import {
  createGmailAuthUrl,
  disconnectGmailAccount,
  getGmailConnectionStatus,
  handleGmailOAuthCallback,
  verifyGmailConnection,
} from '../services/gmail/gmail.service.js';

function resolveCallbackFrontendOrigin(req) {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = (req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || '').trim();

  if (host) {
    if (host.includes('localhost') || host.includes('127.0.0.1')) {
      return (
        env.frontendUrls.find((u) => u.includes('localhost') || u.includes('127.0.0.1')) ||
        'http://localhost:5173'
      );
    }
    const candidate = `${proto}://${host}`.replace(/\/+$/, '');
    if (isOriginAllowed(candidate)) {
      return candidate;
    }
  }

  return (
    env.frontendUrls.find((u) => !u.includes('localhost') && !u.includes('127.0.0.1')) ||
    env.frontendUrls[0] ||
    'http://localhost:5173'
  );
}

export async function getGmailStatus(req, res) {
  const autoRefresh = req.query.verify === 'true' || req.query.refresh === 'true';
  const status = await getGmailConnectionStatus(req.user.id, { autoRefresh });
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(200).json({ success: true, data: status });
}

export async function postGmailVerify(req, res) {
  const status = await verifyGmailConnection(req.user.id);
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(200).json({ success: true, data: status });
}

export async function getGmailAuthUrl(req, res) {
  const returnTo = req.query.returnTo === '/outreach' ? '/outreach' : '/settings';
  const data = await createGmailAuthUrl(req.user.id, { returnTo });
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(200).json({ success: true, data });
}

export async function getGmailCallback(req, res) {
  const targetOrigin = resolveCallbackFrontendOrigin(req);
  const stateStr = req.query.state ? String(req.query.state) : '';
  const returnToOutreach = stateStr.startsWith('outreach_');
  const basePath = returnToOutreach ? '/outreach?' : '/settings?section=email&';
  try {
    await handleGmailOAuthCallback({
      code: req.query.code ? String(req.query.code) : '',
      state: stateStr,
      oauthError: req.query.error ? String(req.query.error) : '',
    });
    res.redirect(`${targetOrigin}${basePath}gmail=connected`);
  } catch (err) {
    const code = err?.code || 'GMAIL_OAUTH_FAILED';
    res.redirect(`${targetOrigin}${basePath}gmail=error&reason=${encodeURIComponent(code)}`);
  }
}

export async function postGmailDisconnect(req, res) {
  const status = await disconnectGmailAccount(req.user.id);
  res.status(200).json({ success: true, data: status });
}
