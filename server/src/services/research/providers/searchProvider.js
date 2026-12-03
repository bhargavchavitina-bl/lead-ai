import { GoogleGenAI } from '@google/genai';
import { env } from '../../../config/env.js';
import {
  extractNormalizedDomain,
  isDirectoryOrSocialDomain,
  normalizeWebsiteOrigin,
} from '../../../utils/domain.js';
import { sanitizeExternalText } from './websiteFetcher.js';

function buildQuery({ companyName, website, industry, country }) {
  const domain = website ? website.replace(/^https?:\/\//i, '').replace(/\/.*$/, '') : '';
  const parts = [companyName, domain, industry, country].filter(Boolean);
  return `${parts.join(' ')} overview products customers news`.trim();
}

function buildDiscoveryQuery({ industry, location, companySize, keywords }) {
  return [industry, keywords, location, companySize, 'B2B company official website']
    .filter(Boolean)
    .join(' ')
    .trim();
}

function safeDomain(rawUrl) {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return null;
  }
}

async function runTavilySearch(query, { apiKey, fetchImpl, timeoutMs }) {
  if (!apiKey) {
    return {
      configured: false,
      provider: 'tavily',
      status: 'not_configured',
      results: [],
      note: 'TAVILY_API_KEY is not configured.',
    };
  }

  const response = await fetchImpl('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'basic',
      max_results: 5,
      include_answer: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily search failed with HTTP ${response.status}.`);
  }

  const json = await response.json();
  const results = (json.results || []).slice(0, 5).map((item) => ({
    title: sanitizeExternalText(item.title || item.url),
    url: item.url,
    domain: safeDomain(item.url),
    snippet: sanitizeExternalText(item.content || '').slice(0, 450),
    excerpt: sanitizeExternalText(item.content || '').slice(0, 2000),
    sourceType: 'WEB_SEARCH',
    publishedAt: item.published_date || null,
    fetchedAt: new Date().toISOString(),
  }));

  return {
    configured: true,
    provider: 'tavily',
    status: results.length > 0 ? 'collected' : 'no_results',
    results,
  };
}

async function runSerperSearch(query, { apiKey, fetchImpl, timeoutMs }) {
  if (!apiKey) {
    return {
      configured: false,
      provider: 'serper',
      status: 'not_configured',
      results: [],
      note: 'SERPER_API_KEY is not configured.',
    };
  }

  const response = await fetchImpl('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': apiKey,
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ q: query, num: 5 }),
  });

  if (!response.ok) {
    throw new Error(`Serper search failed with HTTP ${response.status}.`);
  }

  const json = await response.json();
  const results = (json.organic || []).slice(0, 5).map((item) => ({
    title: sanitizeExternalText(item.title || item.link),
    url: item.link,
    domain: safeDomain(item.link),
    snippet: sanitizeExternalText(item.snippet || '').slice(0, 450),
    excerpt: sanitizeExternalText(item.snippet || '').slice(0, 1200),
    sourceType: 'WEB_SEARCH',
    publishedAt: item.date && !Number.isNaN(Date.parse(item.date)) ? new Date(item.date).toISOString() : null,
    fetchedAt: new Date().toISOString(),
  }));

  return {
    configured: true,
    provider: 'serper',
    status: results.length > 0 ? 'collected' : 'no_results',
    results,
  };
}

async function runBraveSearch(query, { apiKey, fetchImpl, timeoutMs }) {
  if (!apiKey) {
    return {
      configured: false,
      provider: 'brave',
      status: 'not_configured',
      results: [],
      note: 'BRAVE_SEARCH_API_KEY is not configured.',
    };
  }

  const url = new URL('https://api.search.brave.com/res/v1/web/search');
  url.searchParams.set('q', query);
  url.searchParams.set('count', '5');

  const response = await fetchImpl(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Brave Search failed with HTTP ${response.status}.`);
  }

  const json = await response.json();
  const results = (json.web?.results || []).slice(0, 5).map((item) => ({
    title: sanitizeExternalText(item.title || item.url),
    url: item.url,
    domain: safeDomain(item.url),
    snippet: sanitizeExternalText(item.description || '').slice(0, 450),
    excerpt: sanitizeExternalText(item.description || '').slice(0, 1200),
    sourceType: 'WEB_SEARCH',
    publishedAt: item.age || null,
    fetchedAt: new Date().toISOString(),
  }));

  return {
    configured: true,
    provider: 'brave',
    status: results.length > 0 ? 'collected' : 'no_results',
    results,
  };
}

async function runGeminiGroundingSearch(query, { apiKey, model }) {
  if (!apiKey) {
    return {
      configured: false,
      provider: 'gemini_grounding',
      status: 'not_configured',
      results: [],
      note: 'GEMINI_API_KEY is not configured.',
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: model || env.geminiModel,
    contents: `Find factual public information and official sources for: ${query}. Return concise verifiable facts only.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const results = chunks
    .map((chunk) => chunk.web)
    .filter((web) => web?.uri)
    .slice(0, 5)
    .map((web) => ({
      title: sanitizeExternalText(web.title || web.uri),
      url: web.uri,
      domain: safeDomain(web.uri),
      snippet: sanitizeExternalText(response.text || '').slice(0, 350),
      excerpt: sanitizeExternalText(response.text || '').slice(0, 1500),
      sourceType: 'WEB_SEARCH',
      publishedAt: null,
      fetchedAt: new Date().toISOString(),
    }));

  return {
    configured: true,
    provider: 'gemini_grounding',
    status: results.length > 0 ? 'collected' : 'no_results',
    results,
  };
}

async function executeProviderSearch(providerName, query, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs || env.researchFetchTimeoutMs;

  if (providerName === 'none') {
    return {
      configured: false,
      provider: 'none',
      status: 'not_configured',
      results: [],
      note: 'External web search provider is not configured (RESEARCH_SEARCH_PROVIDER=none). Using live official website fetching and workspace records only.',
    };
  }

  try {
    if (providerName === 'tavily') {
      return await runTavilySearch(query, {
        apiKey: options.tavilyApiKey ?? env.tavilyApiKey,
        fetchImpl,
        timeoutMs,
      });
    }
    if (providerName === 'serper') {
      return await runSerperSearch(query, {
        apiKey: options.serperApiKey ?? env.serperApiKey,
        fetchImpl,
        timeoutMs,
      });
    }
    if (providerName === 'brave') {
      return await runBraveSearch(query, {
        apiKey: options.braveSearchApiKey ?? env.braveSearchApiKey,
        fetchImpl,
        timeoutMs,
      });
    }
    if (providerName === 'gemini_grounding') {
      return await runGeminiGroundingSearch(query, {
        apiKey: options.geminiApiKey ?? env.geminiApiKey,
        model: options.geminiModel ?? env.geminiModel,
      });
    }

    return {
      configured: false,
      provider: providerName,
      status: 'unsupported',
      results: [],
      note: `Unsupported search provider "${providerName}".`,
    };
  } catch (err) {
    return {
      configured: true,
      provider: providerName,
      status: 'unavailable',
      results: [],
      note: err instanceof Error ? err.message : 'External search provider unavailable.',
    };
  }
}

/**
 * Create a replaceable external web search provider adapter.
 */
export function createSearchProvider(options = {}) {
  const providerName = (options.provider || env.researchSearchProvider || 'none').toLowerCase();

  return {
    providerName,
    async search(target) {
      const query = buildQuery(target);
      return executeProviderSearch(providerName, query, options);
    },
    async discoverCompanies({ industry, location, companySize, keywords, maxResults = 5 }) {
      const query = buildDiscoveryQuery({ industry, location, companySize, keywords });
      const raw = await executeProviderSearch(providerName, query, options);

      const seenDomains = new Set();
      const candidates = [];
      for (const item of raw.results || []) {
        const domain = extractNormalizedDomain(item.url);
        const website = normalizeWebsiteOrigin(item.url);
        if (!domain || !website || isDirectoryOrSocialDomain(domain) || seenDomains.has(domain)) {
          continue;
        }
        seenDomains.add(domain);
        const inferredName = (item.title || domain)
          .split(/[|\-–—:]/)[0]
          .trim()
          .slice(0, 100);
        candidates.push({
          companyName: inferredName || domain,
          website,
          domain,
          searchSource: item,
        });
        if (candidates.length >= maxResults) break;
      }

      return {
        ...raw,
        candidates,
      };
    },
  };
}
