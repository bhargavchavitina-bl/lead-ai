import { env } from '../config/env.js';
import {
  createGmailAuthUrl,
  disconnectGmailAccount,
  getGmailConnectionStatus,
  handleGmailOAuthCallback,
} from '../services/gmail/gmail.service.js';

export async function getGmailStatus(req, res) {
  const status = await getGmailConnectionStatus(req.user.id);
  res.status(200).json({ success: true, data: status });
}

export async function getGmailAuthUrl(req, res) {
  const data = await createGmailAuthUrl(req.user.id);
  res.status(200).json({ success: true, data });
}

export async function getGmailCallback(req, res) {
  const targetOrigin = env.frontendUrls[0] || 'http://localhost:5173';
  try {
    await handleGmailOAuthCallback({
      code: req.query.code ? String(req.query.code) : '',
      state: req.query.state ? String(req.query.state) : '',
      oauthError: req.query.error ? String(req.query.error) : '',
    });
    res.redirect(`${targetOrigin}/settings?section=email&gmail=connected`);
  } catch (err) {
    const code = err?.code || 'GMAIL_OAUTH_FAILED';
    res.redirect(
      `${targetOrigin}/settings?section=email&gmail=error&reason=${encodeURIComponent(code)}`
    );
  }
}

export async function postGmailDisconnect(req, res) {
  const status = await disconnectGmailAccount(req.user.id);
  res.status(200).json({ success: true, data: status });
}
