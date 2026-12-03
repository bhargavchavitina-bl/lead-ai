import dns from 'node:dns/promises';
import net from 'node:net';
import { env } from '../../../config/env.js';

const MAX_BYTES = 512 * 1024;
const MAX_TEXT_PER_PAGE = 3500;
const MAX_REDIRECTS = 3;
const CANDIDATE_PATHS = ['', '/about', '/about-us', '/services', '/solutions', '/products'];

function isPrivateOrReservedIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIp(ip) {
  if (!ip) return true;
  const cleaned = ip.split('%')[0].toLowerCase();
  if (net.isIPv4(cleaned)) return isPrivateOrReservedIpv4(cleaned);
  if (!net.isIPv6(cleaned)) return true;

  if (cleaned === '::' || cleaned === '::1') return true;
  if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return true;
  if (cleaned.startsWith('fe80:') || cleaned.startsWith('fe90:') || cleaned.startsWith('fea') || cleaned.startsWith('feb')) {
    return true;
  }
  if (cleaned.startsWith('::ffff:')) {
    const mapped = cleaned.slice(7);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
  }
  return false;
}

export async function assertSafePublicUrl(rawUrl, lookupFn = dns.lookup) {
  let parsed;
  try {
    const withScheme = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Invalid website URL.');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http and https URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not permitted.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are blocked for security.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved IP addresses are blocked for security.');
    }
    return parsed;
  }

  const resolved = await lookupFn(host, { all: true });
  if (!Array.isArray(resolved) || resolved.length === 0) {
    throw new Error(`Unable to resolve DNS for ${host}.`);
  }
  for (const entry of resolved) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new Error('Resolved IP address belongs to a private or reserved network.');
    }
  }

  return parsed;
}

export function sanitizeExternalText(input = '') {
  return String(input)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractPageSignals(html = '', url = '') {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDescMatch =
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i) ||
    html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);

  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|section|article|tr|br)>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  const cleanText = sanitizeExternalText(stripped).slice(0, MAX_TEXT_PER_PAGE);
  const title = sanitizeExternalText(titleMatch?.[1] || '') || url;
  const metaDescription = sanitizeExternalText(metaDescMatch?.[1] || '');
  const snippet = metaDescription
    ? `${metaDescription} — ${cleanText.slice(0, 320)}`.slice(0, 400)
    : cleanText.slice(0, 400);

  // Capture only explicit public mailto contacts literally published on the official site.
  const mailtoMatches = [...html.matchAll(/href=["']mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})["']/gi)]
    .map((m) => m[1].toLowerCase())
    .filter((email) => !/(noreply|no-reply|example\.com|sentry\.|wixpress)/i.test(email));
  const publicEmails = Array.from(new Set(mailtoMatches)).slice(0, 3);

  return {
    title,
    metaDescription,
    snippet,
    excerpt: cleanText,
    publicEmails,
  };
}

async function readResponseWithLimit(response, maxBytes = MAX_BYTES) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks).toString('utf8');
}

async function safeFetchPage(rawUrl, { fetchImpl = fetch, lookupFn = dns.lookup, timeoutMs } = {}) {
  let currentUrl = (await assertSafePublicUrl(rawUrl, lookupFn)).toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetchImpl(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs || env.researchFetchTimeoutMs),
      headers: {
        'User-Agent': 'AutonomousLeadAgent-ResearchBot/1.0 (+https://localhost)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location');
      if (!loc) throw new Error(`Redirect response ${response.status} without location.`);
      const nextUrl = new URL(loc, currentUrl).toString();
      currentUrl = (await assertSafePublicUrl(nextUrl, lookupFn)).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText || ''}`.trim());
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml+xml') &&
      !contentType.includes('text/plain')
    ) {
      throw new Error(`Unsupported content type "${contentType}".`);
    }

    const body = await readResponseWithLimit(response);
    const lastModified = response.headers.get('last-modified');
    const publishedAt = lastModified && !Number.isNaN(Date.parse(lastModified))
      ? new Date(lastModified).toISOString()
      : null;

    const extracted = extractPageSignals(body, currentUrl);
    return {
      url: currentUrl,
      domain: new URL(currentUrl).hostname,
      publishedAt,
      fetchedAt: new Date().toISOString(),
      ...extracted,
    };
  }

  throw new Error('Exceeded maximum HTTP redirects.');
}

/**
 * Gather verified public content from the company's official website and standard public pages.
 */
export async function fetchOfficialWebsiteEvidence(
  websiteUrl,
  { fetchImpl = fetch, lookupFn = dns.lookup, timeoutMs } = {}
) {
  if (!websiteUrl || !String(websiteUrl).trim()) {
    return {
      status: 'no_website',
      sources: [],
      errors: ['No official website URL is recorded on this company.'],
    };
  }

  let baseUrl;
  try {
    baseUrl = await assertSafePublicUrl(websiteUrl, lookupFn);
  } catch (err) {
    return {
      status: 'blocked_or_invalid',
      sources: [],
      errors: [err instanceof Error ? err.message : 'Website URL failed validation.'],
    };
  }

  const origin = `${baseUrl.protocol}//${baseUrl.host}`;
  const candidateUrls = Array.from(
    new Set(CANDIDATE_PATHS.map((suffix) => `${origin}${suffix || '/'}`))
  );

  // Skip test placeholder RFC 2606 / synthetic demo domains rapidly? Wait: attempt real fetch gracefully,
  // recording actual DNS/HTTP unavailability instead of pretending or guessing.
  const settled = await Promise.allSettled(
    candidateUrls.slice(0, 4).map((targetUrl) =>
      safeFetchPage(targetUrl, { fetchImpl, lookupFn, timeoutMs })
    )
  );

  const sources = [];
  const errors = [];
  const seenUrls = new Set();

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      const page = outcome.value;
      if (!seenUrls.has(page.url) && page.excerpt.length >= 20) {
        seenUrls.add(page.url);
        sources.push({
          title: page.title,
          url: page.url,
          domain: page.domain,
          snippet: page.snippet,
          excerpt: page.excerpt,
          publicEmails: page.publicEmails || [],
          sourceType: 'OFFICIAL_WEBSITE',
          publishedAt: page.publishedAt,
          fetchedAt: page.fetchedAt,
        });
      }
    } else {
      errors.push(outcome.reason?.message || 'Unable to fetch webpage.');
    }
  }

  return {
    status: sources.length > 0 ? 'collected' : 'unreachable',
    sources,
    errors: errors.slice(0, 4),
  };
}
