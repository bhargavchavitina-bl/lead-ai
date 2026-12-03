import { createSearchProvider } from './searchProvider.js';
import { fetchOfficialWebsiteEvidence, sanitizeExternalText } from './websiteFetcher.js';

/**
 * Gather verifiable evidence from:
 * 1) Official company website (live HTTP fetch with SSRF protection)
 * 2) Configured replaceable external search provider (if enabled)
 * 3) Workspace records supplied by the user (tagged USER_SUPPLIED)
 */
export async function collectCompanyResearchEvidence(
  { company, lead = null },
  deps = {}
) {
  const searchProvider = deps.searchProvider || createSearchProvider(deps.searchOptions);
  const fetchWebsite = deps.fetchOfficialWebsiteEvidence || fetchOfficialWebsiteEvidence;

  const [websiteResult, searchResult] = await Promise.all([
    fetchWebsite(company?.website || '', deps.websiteOptions),
    searchProvider.search({
      companyName: company?.name || '',
      website: company?.website || '',
      industry: company?.industry || '',
      country: company?.country || '',
    }),
  ]);

  const seenUrls = new Set();
  const sources = [];

  // Prefer official website sources first
  for (const src of websiteResult.sources || []) {
    if (!seenUrls.has(src.url)) {
      seenUrls.add(src.url);
      sources.push(src);
    }
  }

  for (const src of searchResult.results || []) {
    if (src.url && !seenUrls.has(src.url)) {
      seenUrls.add(src.url);
      sources.push(src);
    }
  }

  const officialCount = sources.filter((s) => s.sourceType === 'OFFICIAL_WEBSITE').length;
  const searchCount = sources.filter((s) => s.sourceType === 'WEB_SEARCH').length;

  const suppliedSummaryParts = [
    company?.name ? `Company Name: ${sanitizeExternalText(company.name)}` : null,
    company?.website ? `Recorded Website: ${sanitizeExternalText(company.website)}` : null,
    company?.industry ? `Recorded Industry: ${sanitizeExternalText(company.industry)}` : null,
    company?.country || company?.location
      ? `Recorded Location: ${sanitizeExternalText([company.location, company.country].filter(Boolean).join(', '))}`
      : null,
    company?.companySize ? `Recorded Size: ${sanitizeExternalText(company.companySize)}` : null,
    company?.description ? `Recorded Notes/Overview: ${sanitizeExternalText(company.description)}` : null,
    company?.businessModel ? `Recorded Business Model: ${sanitizeExternalText(company.businessModel)}` : null,
    lead
      ? `Target Lead Contact Role: ${sanitizeExternalText([lead.jobTitle, lead.notes].filter(Boolean).join(' — '))}`
      : null,
  ].filter(Boolean);

  // Objective evidence quality calculation separate from AI fit score
  let evidenceQualityScore = 15; // minimal workspace metadata baseline
  if (officialCount >= 1) evidenceQualityScore += 35;
  if (officialCount >= 2) evidenceQualityScore += 15;
  if (searchCount >= 1) evidenceQualityScore += 20;
  if (searchCount >= 3) evidenceQualityScore += 15;
  evidenceQualityScore = Math.min(100, evidenceQualityScore);

  return {
    sources,
    officialCount,
    searchCount,
    totalPublicSources: officialCount + searchCount,
    websiteFetchStatus: websiteResult.status,
    websiteErrors: websiteResult.errors || [],
    searchProvider: searchResult.provider,
    searchProviderConfigured: Boolean(searchResult.configured),
    searchProviderStatus: searchResult.status,
    searchNote: searchResult.note || null,
    suppliedContext: suppliedSummaryParts.join('\n'),
    evidenceQualityScore,
    gatheredAt: new Date().toISOString(),
  };
}
