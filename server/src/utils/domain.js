const BLOCKED_DISCOVERY_DOMAINS = new Set([
  'linkedin.com',
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'youtube.com',
  'tiktok.com',
  'wikipedia.org',
  'g2.com',
  'capterra.com',
  'crunchbase.com',
  'glassdoor.com',
  'indeed.com',
  'reddit.com',
  'medium.com',
  'github.com',
  'bloomberg.com',
  'forbes.com',
  'techcrunch.com',
  'yelp.com',
  'trustpilot.com',
  'clutch.co',
  'zoominfo.com',
  'apollo.io',
]);

/**
 * Extract normalized lowercase root hostname without leading "www.".
 */
export function extractNormalizedDomain(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || !host.includes('.')) return null;
    return host;
  } catch {
    return null;
  }
}

/**
 * Normalize a website string to its canonical origin URL when valid.
 */
export function normalizeWebsiteOrigin(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function isDirectoryOrSocialDomain(domain) {
  if (!domain) return true;
  const normalized = domain.toLowerCase().replace(/^www\./, '');
  if (BLOCKED_DISCOVERY_DOMAINS.has(normalized)) return true;
  for (const blocked of BLOCKED_DISCOVERY_DOMAINS) {
    if (normalized.endsWith(`.${blocked}`)) return true;
  }
  return false;
}
