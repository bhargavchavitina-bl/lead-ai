import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';

/**
 * Build live operational health metadata including Supabase PostgreSQL status.
 */
export async function getHealthStatus() {
  let database = 'unreachable';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = 'connected';
      break;
    } catch {
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 250));
      }
    }
  }

  return {
    status: database === 'connected' ? 'ok' : 'degraded',
    service: 'autonomous-lead-agent-api',
    phase: 8,
    environment: env.nodeEnv,
    database,
    geminiConfigured: Boolean(env.geminiApiKey),
    geminiModel: env.geminiModel,
    gmailConfigured: Boolean(env.gmailClientId && env.gmailClientSecret),
    tokenEncryptionConfigured: Boolean(env.tokenEncryptionKey),
    schedulerEnabled: Boolean(env.enableBackgroundScheduler),
    autonomousAgentEnabled: Boolean(env.enableAutonomousAgent),
    serverless: Boolean(env.isVercel),
    cronConfigured: Boolean(env.cronSecret || env.isVercel),
    searchProvider: env.researchSearchProvider,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
