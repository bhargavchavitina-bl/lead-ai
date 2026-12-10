import { Router } from 'express';
import {
  getGmailAuthUrl,
  getGmailCallback,
  getGmailStatus,
  postGmailDisconnect,
  postGmailVerify,
} from '../controllers/gmail.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { gmailLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Google redirects the user's browser to /api/gmail/callback; CSRF state binds it safely to the user.
router.get('/callback', gmailLimiter, getGmailCallback);

router.use(requireAuth, gmailLimiter);
router.get('/status', getGmailStatus);
router.get('/auth-url', getGmailAuthUrl);
router.post('/verify', postGmailVerify);
router.post('/disconnect', postGmailDisconnect);

export default router;
