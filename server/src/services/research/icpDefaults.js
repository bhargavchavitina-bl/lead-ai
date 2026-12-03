export const DEFAULT_ICP_CRITERIA_WEIGHTS = {
  industryRelevance: 20,
  companySize: 15,
  businessModel: 10,
  operationalComplexity: 15,
  automationPotential: 15,
  technologyReadiness: 10,
  potentialRoi: 10,
  serviceAlignment: 5,
};

export const DEFAULT_QUALIFICATION_WEIGHTS = {
  industryRelevance: 25,
  companySize: 20,
  locationRelevance: 15,
  businessProblemAlignment: 25,
  evidenceCompleteness: 15,
};

export function buildDefaultIcpData(userId) {
  return {
    userId,
    name: 'Default B2B Automation ICP',
    isDefault: true,
    targetIndustries: ['FinTech & SaaS', 'Logistics', 'HealthTech', 'LegalTech', 'E-Commerce'],
    targetCompanySizes: ['20-200 employees', '50-500 employees', '100-500 employees'],
    targetGeographies: ['United States', 'Canada', 'United Kingdom', 'Germany'],
    businessModels: ['B2B SaaS', 'Marketplace', 'Multi-site Operations', 'Managed Services'],
    businessRequirements:
      'B2B organizations with multi-step operational, finance, compliance, or support workflows that benefit from automated triage and system integration.',
    customerPainPoints: [
      'Manual document or ticket processing',
      'Disconnected CRM and operational spreadsheets',
      'Slow lead response or manual qualification bottlenecks',
    ],
    servicesOffered:
      'Custom AI workflow automation, document triage, support copilot, and CRM pipeline intelligence',
    criteriaWeights: DEFAULT_ICP_CRITERIA_WEIGHTS,
    qualificationWeights: DEFAULT_QUALIFICATION_WEIGHTS,
    disqualifiers: ['Pure consumer hobbyist site', 'Direct agency competitor', 'Defunct business'],
    minHighFitScore: 80,
    minModerateFitScore: 60,
    minLowFitScore: 40,
  };
}
