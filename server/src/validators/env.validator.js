const ALLOWED_ENVIRONMENTS = new Set(['development', 'test', 'production']);
const ALLOWED_SEARCH_PROVIDERS = new Set(['none', 'tavily', 'serper', 'brave', 'gemini_grounding']);

function parsePositiveInt(rawValue, fallback, name, min = 1000, max = 120000) {
  if (rawValue === undefined || rawValue === '') return fallback;
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${name} "${rawValue}". Expected an integer between ${min} and ${max}.`);
  }
  return parsed;
}

/**
 * Validate and normalize server runtime environment variables.
 * Database and auth variables are validated without logging secrets.
 */
export function validateEnv(rawEnv) {
  const rawPort = rawEnv.PORT ?? '5000';
  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer between 1 and 65535.`);
  }

  const isVercel = rawEnv.VERCEL === '1' || Boolean(rawEnv.VERCEL_ENV);
  const vercelEnv = (rawEnv.VERCEL_ENV || '').trim().toLowerCase();
  const inferredEnv =
    rawEnv.NODE_ENV === 'test'
      ? 'test'
      : vercelEnv === 'production' || vercelEnv === 'preview'
        ? 'production'
        : rawEnv.NODE_ENV || 'development';
  const nodeEnv = inferredEnv.trim();
  if (!ALLOWED_ENVIRONMENTS.has(nodeEnv)) {
    throw new Error(
      `Invalid NODE_ENV "${nodeEnv}". Expected one of: ${Array.from(ALLOWED_ENVIRONMENTS).join(', ')}.`
    );
  }

  const rawFrontendUrl = rawEnv.FRONTEND_URL || 'http://localhost:5173';
  const configuredFrontendUrls = rawFrontendUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const vercelHostOrigins = [
    rawEnv.VERCEL_PROJECT_PRODUCTION_URL,
    rawEnv.VERCEL_URL,
    rawEnv.VERCEL_BRANCH_URL,
  ]
    .map((host) => (host || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, ''))
    .filter(Boolean)
    .map((host) => `https://${host}`);

  const frontendUrls = Array.from(
    new Set([
      ...configuredFrontendUrls,
      'https://lead-ai-flax.vercel.app',
      ...vercelHostOrigins,
    ])
  );

  if (frontendUrls.length === 0) {
    throw new Error('FRONTEND_URL must define at least one allowed origin.');
  }

  const databaseUrl = (rawEnv.DATABASE_URL || '').trim();
  if (!databaseUrl || !/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    throw new Error('DATABASE_URL must be configured with a valid PostgreSQL connection string.');
  }

  const directUrl = (rawEnv.DIRECT_URL || '').trim();
  const jwtSecret = (rawEnv.JWT_SECRET || '').trim();
  if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }

  const jwtExpiresIn = (rawEnv.JWT_EXPIRES_IN || '7d').trim();
  const isProduction = nodeEnv === 'production' || vercelEnv === 'production';

  const geminiApiKey = (rawEnv.GEMINI_API_KEY || '').trim();
  const geminiModel = (rawEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const geminiTimeoutMs = parsePositiveInt(rawEnv.GEMINI_TIMEOUT_MS, 65000, 'GEMINI_TIMEOUT_MS', 1000, 120000);

  const researchSearchProvider = (rawEnv.RESEARCH_SEARCH_PROVIDER || 'none').trim().toLowerCase();
  if (!ALLOWED_SEARCH_PROVIDERS.has(researchSearchProvider)) {
    throw new Error(
      `Invalid RESEARCH_SEARCH_PROVIDER "${researchSearchProvider}". Expected one of: ${Array.from(ALLOWED_SEARCH_PROVIDERS).join(', ')}.`
    );
  }
  const researchFetchTimeoutMs = parsePositiveInt(
    rawEnv.RESEARCH_FETCH_TIMEOUT_MS,
    10000,
    'RESEARCH_FETCH_TIMEOUT_MS',
    1000,
    60000
  );

  const tokenEncryptionKey = (rawEnv.TOKEN_ENCRYPTION_KEY || '').trim();
  if (tokenEncryptionKey && tokenEncryptionKey.length < 16) {
    throw new Error('TOKEN_ENCRYPTION_KEY must be at least 16 characters when configured.');
  }

  const enableBackgroundScheduler =
    rawEnv.ENABLE_BACKGROUND_SCHEDULER !== undefined
      ? rawEnv.ENABLE_BACKGROUND_SCHEDULER === 'true'
      : nodeEnv !== 'test';
  const schedulerIntervalMs = parsePositiveInt(
    rawEnv.SCHEDULER_INTERVAL_MS,
    60000,
    'SCHEDULER_INTERVAL_MS',
    5000,
    3600000
  );
  const enableAutonomousAgent =
    rawEnv.ENABLE_AUTONOMOUS_AGENT !== undefined
      ? rawEnv.ENABLE_AUTONOMOUS_AGENT === 'true'
      : true;
  const agentDefaultMaxDailyAiCalls = parsePositiveInt(
    rawEnv.AGENT_MAX_DAILY_AI_CALLS,
    40,
    'AGENT_MAX_DAILY_AI_CALLS',
    1,
    1000
  );

  const cookieSecure =
    rawEnv.COOKIE_SECURE !== undefined ? rawEnv.COOKIE_SECURE === 'true' : isProduction;
  const rawSameSite = (rawEnv.COOKIE_SAME_SITE || '').trim().toLowerCase();
  const cookieSameSite = ['lax', 'strict', 'none'].includes(rawSameSite)
    ? rawSameSite
    : cookieSecure
      ? 'none'
      : 'lax';

  return Object.freeze({
    port,
    nodeEnv,
    isVercel,
    vercelEnv,
    frontendUrls: Object.freeze(frontendUrls),
    isDevelopment: nodeEnv === 'development' && !isProduction,
    isProduction,
    databaseUrl,
    directUrl,
    jwtSecret,
    jwtExpiresIn,
    cookieSecure,
    cookieSameSite,
    geminiApiKey,
    geminiModel,
    geminiTimeoutMs,
    researchSearchProvider,
    researchFetchTimeoutMs,
    tavilyApiKey: (rawEnv.TAVILY_API_KEY || '').trim(),
    serperApiKey: (rawEnv.SERPER_API_KEY || '').trim(),
    braveSearchApiKey: (rawEnv.BRAVE_SEARCH_API_KEY || '').trim(),
    gmailClientId: (rawEnv.GMAIL_CLIENT_ID || '').trim(),
    gmailClientSecret: (rawEnv.GMAIL_CLIENT_SECRET || '').trim(),
    gmailRedirectUriConfigured: Boolean((rawEnv.GMAIL_REDIRECT_URI || '').trim()),
    gmailRedirectUri: (
      rawEnv.GMAIL_REDIRECT_URI ||
      (isVercel
        ? `https://${(rawEnv.VERCEL_PROJECT_PRODUCTION_URL || (vercelEnv === 'production' ? 'lead-ai-flax.vercel.app' : rawEnv.VERCEL_URL) || 'lead-ai-flax.vercel.app').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')}/api/gmail/callback`
        : `http://localhost:${port}/api/gmail/callback`)
    ).trim(),
    tokenEncryptionKey,
    cronSecret: (rawEnv.CRON_SECRET || '').trim(),
    enableBackgroundScheduler,
    schedulerIntervalMs,
    enableAutonomousAgent,
    agentDefaultMaxDailyAiCalls,
  });
}
