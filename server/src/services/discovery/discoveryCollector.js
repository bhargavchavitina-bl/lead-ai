import {
  extractNormalizedDomain,
  isDirectoryOrSocialDomain,
  normalizeWebsiteOrigin,
} from '../../utils/domain.js';
import { suggestCandidateDomainsWithGemini } from '../ai/gemini.service.js';
import { createSearchProvider } from '../research/providers/searchProvider.js';
import { fetchOfficialWebsiteEvidence } from '../research/providers/websiteFetcher.js';

function parseTargetUrls(rawInput) {
  if (!rawInput) return [];
  const list = Array.isArray(rawInput)
    ? rawInput
    : String(rawInput).split(/[\n,]+/);
  return list.map((s) => s.trim()).filter(Boolean).slice(0, 10);
}

/**
 * Discover and live-verify candidate B2B companies using optional target URLs,
 * replaceable search providers, and SSRF-safe live official website fetching.
 */
export async function collectDiscoveryCandidates(criteria, deps = {}) {
  const maxResults = Math.min(Math.max(Number(criteria.maxResults) || 5, 1), 10);
  const searchProvider = deps.searchProvider || createSearchProvider();
  const fetchWebsiteFn = deps.fetchWebsiteFn || fetchOfficialWebsiteEvidence;
  const suggestDomainsFn = deps.suggestDomainsFn || suggestCandidateDomainsWithGemini;

  const candidateMap = new Map();
  const addCandidate = (rawUrl, companyName, extraSource = null) => {
    const domain = extractNormalizedDomain(rawUrl);
    const website = normalizeWebsiteOrigin(rawUrl);
    if (!domain || !website || isDirectoryOrSocialDomain(domain)) return;

    const existing = candidateMap.get(domain);
    if (!existing) {
      candidateMap.set(domain, {
        companyName: (companyName || domain).trim().slice(0, 140),
        website,
        domain,
        searchSources: extraSource ? [extraSource] : [],
      });
    } else if (extraSource) {
      existing.searchSources.push(extraSource);
    }
  };

  // 1. Always prioritize explicit user-provided target website URLs first.
  for (const rawUrl of parseTargetUrls(criteria.targetUrls)) {
    const domain = extractNormalizedDomain(rawUrl);
    const derivedName = domain ? domain.split('.')[0].replace(/[-_]/g, ' ') : rawUrl;
    const capitalizedName = derivedName.replace(/\b\w/g, (c) => c.toUpperCase());
    addCandidate(rawUrl, capitalizedName);
  }

  // 2. Run pluggable external search provider when configured.
  const searchOutcome = await searchProvider.discoverCompanies({
    industry: criteria.industry,
    location: criteria.location,
    companySize: criteria.companySize,
    keywords: criteria.keywords,
    maxResults,
  });

  for (const cand of searchOutcome.candidates || []) {
    if (candidateMap.size >= maxResults + 3) break;
    addCandidate(cand.website, cand.companyName, cand.searchSource || null);
  }

  // 3. When external search provider is disabled or returned fewer candidates than requested,
  // ask Gemini for an unverified shortlist of real company domains and verify EVERY domain via live HTTP fetch.
  let modelUsed = null;
  if (candidateMap.size < maxResults && deps.disableAiCandidateShortlist !== true) {
    try {
      const suggestion = await suggestDomainsFn(
        {
          industry: criteria.industry,
          location: criteria.location,
          companySize: criteria.companySize,
          keywords: criteria.keywords,
          maxResults: maxResults - candidateMap.size + 2,
          excludeDomains: Array.from(candidateMap.keys()),
        },
        deps.geminiDeps
      );
      modelUsed = suggestion.modelUsed || null;
      for (const cand of suggestion.candidates || []) {
        if (candidateMap.size >= maxResults + 4) break;
        addCandidate(cand.website, cand.companyName);
      }
    } catch (err) {
      // If user already supplied targetUrls or search candidates, proceed gracefully with what we have.
      if (candidateMap.size === 0) throw err;
    }
  }

  const candidateList = Array.from(candidateMap.values()).slice(0, maxResults + 3);
  const verifiedCandidates = [];
  const skippedCandidates = [];

  for (const cand of candidateList) {
    if (verifiedCandidates.length >= maxResults) break;

    const websiteEvidence = await fetchWebsiteFn(cand.website, deps.fetchOptions);
    const combinedSources = [...(websiteEvidence.sources || []), ...(cand.searchSources || [])];

    // Strict verification: reject any domain with zero accessible public sources.
    if (combinedSources.length === 0) {
      skippedCandidates.push({
        domain: cand.domain,
        website: cand.website,
        reason: websiteEvidence.errors?.[0] || 'Official website unreachable or returned no verifiable public content.',
      });
      continue;
    }

    const observedEmails = Array.from(
      new Set(
        (websiteEvidence.sources || []).flatMap((src) =>
          Array.isArray(src.publicEmails) ? src.publicEmails : []
        )
      )
    );

    const officialTitle = websiteEvidence.sources?.[0]?.title || '';
    const cleanedTitleName = officialTitle
      .split(/[|\-–—:]/)[0]
      .trim()
      .slice(0, 100);

    verifiedCandidates.push({
      companyName:
        cleanedTitleName && cleanedTitleName.length >= 2 && cleanedTitleName.length <= 45
          ? cleanedTitleName
          : cand.companyName,
      website: cand.website,
      domain: cand.domain,
      websiteStatus: websiteEvidence.status,
      sources: combinedSources,
      publicEmails: observedEmails,
    });
  }

  return {
    providerUsed: searchOutcome.provider || 'none',
    searchProviderStatus: searchOutcome.status || 'not_configured',
    searchNote: searchOutcome.note || null,
    modelUsed,
    verifiedCandidates,
    skippedCandidates,
  };
}
