import { useEffect, useMemo, useState } from 'react';
import { Award, Building2, CheckCircle2, Save, Sliders, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Input, Textarea } from '../components/ui/Input.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

const QUAL_WEIGHT_FIELDS = [
  ['industryRelevance', 'Industry Relevance', 'Matches configured target industries'],
  ['companySize', 'Company Size', 'Matches target headcount range'],
  ['locationRelevance', 'Location Relevance', 'Matches target geographic markets'],
  ['businessProblemAlignment', 'Business Problem Alignment', 'Aligns with pain points & services offered'],
  ['evidenceCompleteness', 'Evidence & Completeness', 'Public sources & verified field completeness'],
];

const RESEARCH_WEIGHT_FIELDS = [
  ['industryRelevance', 'Industry Relevance'],
  ['companySize', 'Company Size'],
  ['businessModel', 'Business Model'],
  ['operationalComplexity', 'Operational Complexity'],
  ['automationPotential', 'Automation Potential'],
  ['technologyReadiness', 'Technology Readiness'],
  ['potentialRoi', 'Potential ROI'],
  ['serviceAlignment', 'Service Alignment'],
];

const splitCsv = (val) =>
  String(val || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const splitLines = (val) =>
  String(val || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

export function IcpConfigPage({ embedded = false }) {
  const { icpProfile, updateIcpProfile, settings, updateSettingsSection } = useAppState();
  const [bpForm, setBpForm] = useState(settings.businessProfile || {});
  const [bpSaving, setBpSaving] = useState(false);

  const [form, setForm] = useState({
    name: 'Default B2B Automation ICP',
    targetIndustries: '',
    targetCompanySizes: '',
    targetGeographies: '',
    businessModels: '',
    businessRequirements: '',
    customerPainPoints: '',
    servicesOffered: '',
    disqualifiers: '',
    minHighFitScore: 80,
    minModerateFitScore: 60,
    minLowFitScore: 40,
    qualificationWeights: {
      industryRelevance: 25,
      companySize: 20,
      locationRelevance: 15,
      businessProblemAlignment: 25,
      evidenceCompleteness: 15,
    },
    criteriaWeights: {
      industryRelevance: 20,
      companySize: 15,
      businessModel: 10,
      operationalComplexity: 15,
      automationPotential: 15,
      technologyReadiness: 10,
      potentialRoi: 10,
      serviceAlignment: 5,
    },
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setBpForm(settings.businessProfile || {});
  }, [settings.businessProfile]);

  useEffect(() => {
    if (!icpProfile) return;
    setForm({
      name: icpProfile.name || 'Default B2B Automation ICP',
      targetIndustries: (icpProfile.targetIndustries || []).join(', '),
      targetCompanySizes: (icpProfile.targetCompanySizes || []).join(', '),
      targetGeographies: (icpProfile.targetGeographies || []).join(', '),
      businessModels: (icpProfile.businessModels || []).join(', '),
      businessRequirements: icpProfile.businessRequirements || '',
      customerPainPoints: (icpProfile.customerPainPoints || []).join('\n'),
      servicesOffered: icpProfile.servicesOffered || '',
      disqualifiers: (icpProfile.disqualifiers || []).join(', '),
      minHighFitScore: icpProfile.minHighFitScore ?? 80,
      minModerateFitScore: icpProfile.minModerateFitScore ?? 60,
      minLowFitScore: icpProfile.minLowFitScore ?? 40,
      qualificationWeights: {
        industryRelevance: icpProfile.qualificationWeights?.industryRelevance ?? 25,
        companySize: icpProfile.qualificationWeights?.companySize ?? 20,
        locationRelevance: icpProfile.qualificationWeights?.locationRelevance ?? 15,
        businessProblemAlignment: icpProfile.qualificationWeights?.businessProblemAlignment ?? 25,
        evidenceCompleteness: icpProfile.qualificationWeights?.evidenceCompleteness ?? 15,
      },
      criteriaWeights: {
        industryRelevance: icpProfile.criteriaWeights?.industryRelevance ?? 20,
        companySize: icpProfile.criteriaWeights?.companySize ?? 15,
        businessModel: icpProfile.criteriaWeights?.businessModel ?? 10,
        operationalComplexity: icpProfile.criteriaWeights?.operationalComplexity ?? 15,
        automationPotential: icpProfile.criteriaWeights?.automationPotential ?? 15,
        technologyReadiness: icpProfile.criteriaWeights?.technologyReadiness ?? 10,
        potentialRoi: icpProfile.criteriaWeights?.potentialRoi ?? 10,
        serviceAlignment: icpProfile.criteriaWeights?.serviceAlignment ?? 5,
      },
    });
  }, [icpProfile]);

  const qualWeightTotal = useMemo(
    () =>
      Object.values(form.qualificationWeights).reduce(
        (acc, val) => acc + Math.max(0, Number(val) || 0),
        0
      ),
    [form.qualificationWeights]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedBanner(false);
    setSaving(true);
    try {
      const qualificationWeights = Object.fromEntries(
        Object.entries(form.qualificationWeights).map(([k, v]) => [k, Math.max(0, Number(v) || 0)])
      );
      const criteriaWeights = Object.fromEntries(
        Object.entries(form.criteriaWeights).map(([k, v]) => [k, Math.max(0, Number(v) || 0)])
      );

      await updateIcpProfile({
        name: form.name.trim(),
        targetIndustries: splitCsv(form.targetIndustries),
        targetCompanySizes: splitCsv(form.targetCompanySizes),
        targetGeographies: splitCsv(form.targetGeographies),
        businessModels: splitCsv(form.businessModels),
        businessRequirements: form.businessRequirements.trim(),
        customerPainPoints: splitLines(form.customerPainPoints),
        servicesOffered: form.servicesOffered.trim(),
        disqualifiers: splitCsv(form.disqualifiers),
        minHighFitScore: Number(form.minHighFitScore),
        minModerateFitScore: Number(form.minModerateFitScore),
        minLowFitScore: Number(form.minLowFitScore),
        qualificationWeights,
        criteriaWeights,
      });
      setSavedBanner(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save ICP profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusinessProfile = async (e) => {
    e.preventDefault();
    setBpSaving(true);
    try {
      await updateSettingsSection('businessProfile', bpForm);
    } finally {
      setBpSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title="Business Profile & ICP"
          description="Define your business profile, target industries, company sizes, locations, business requirements, customer pain points, services offered, and configurable lead scoring weights in Supabase PostgreSQL."
          demoLabel={icpProfile?.name || 'Active ICP'}
          actions={
            <Link to="/leads">
              <Button variant="secondary">Go to Leads Pipeline</Button>
            </Link>
          }
        />
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-cyan-400" />
              Business Profile &amp; Growth Objectives
            </CardTitle>
            <CardDescription>
              Company identity, challenges, competitors, and outreach objectives persisted in Supabase PostgreSQL.
            </CardDescription>
          </div>
          <Badge tone="info">Saved in Profile</Badge>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveBusinessProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                label="Business Name"
                placeholder="e.g., Horizon AI Systems"
                value={bpForm.businessName || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, businessName: e.target.value }))}
              />
              <Input
                label="Website URL"
                placeholder="https://yourbusiness.com"
                value={bpForm.websiteUrl || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, websiteUrl: e.target.value }))}
              />
              <Input
                label="Primary Industry"
                placeholder="e.g., B2B SaaS & Automation"
                value={bpForm.industry || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, industry: e.target.value }))}
              />
            </div>
            <Textarea
              label="Business Description"
              rows={2}
              placeholder="Summarize what your business sells and the core value proposition..."
              value={bpForm.businessDescription || ''}
              onChange={(e) => setBpForm((p) => ({ ...p, businessDescription: e.target.value }))}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Target Audience"
                placeholder="e.g., COO / VP Operations at mid-market logistics firms"
                value={bpForm.targetAudience || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, targetAudience: e.target.value }))}
              />
              <Input
                label="Target Geographical Market"
                placeholder="e.g., United States, Canada, UK"
                value={bpForm.targetMarket || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, targetMarket: e.target.value }))}
              />
              <Input
                label="Main Competitors (Optional)"
                placeholder="e.g., Competitor A, Competitor B"
                value={bpForm.competitors || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, competitors: e.target.value }))}
              />
              <Input
                label="Current Customer Acquisition Methods"
                placeholder="e.g., Referrals, LinkedIn outbound, Content"
                value={bpForm.acquisitionMethods || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, acquisitionMethods: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Textarea
                label="Current Business Challenges"
                rows={2}
                placeholder="Key growth bottlenecks or lead generation issues..."
                value={bpForm.currentChallenges || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, currentChallenges: e.target.value }))}
              />
              <Textarea
                label="Monthly / Quarterly Growth Objectives"
                rows={2}
                placeholder="e.g., Book 20 qualified discovery calls/month"
                value={bpForm.growthObjectives || ''}
                onChange={(e) => setBpForm((p) => ({ ...p, growthObjectives: e.target.value }))}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="secondary" disabled={bpSaving}>
                <Save className="h-3.5 w-3.5" />
                {bpSaving ? 'Saving Profile...' : 'Save Business Profile'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-cyan-400" />
                ICP Criteria &amp; Requirements
              </CardTitle>
              <CardDescription>
                Used by Gemini AI Lead Qualification, Discovery, and Company Research scoring engines.
              </CardDescription>
            </div>
            <Badge tone="info">PostgreSQL Persisted</Badge>
          </CardHeader>

          <CardContent>
            <form id="icp-page-form" onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="ICP Profile Name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Target Industries (comma-separated)"
                  placeholder="FinTech & SaaS, Logistics, HealthTech"
                  value={form.targetIndustries}
                  onChange={(e) => setForm((p) => ({ ...p, targetIndustries: e.target.value }))}
                />
                <Input
                  label="Target Company Sizes (comma-separated)"
                  placeholder="20-200 employees, 50-500 employees"
                  value={form.targetCompanySizes}
                  onChange={(e) => setForm((p) => ({ ...p, targetCompanySizes: e.target.value }))}
                />
                <Input
                  label="Target Locations (comma-separated)"
                  placeholder="United States, Canada, United Kingdom"
                  value={form.targetGeographies}
                  onChange={(e) => setForm((p) => ({ ...p, targetGeographies: e.target.value }))}
                />
                <Input
                  label="Preferred Business Models"
                  placeholder="B2B SaaS, Marketplace, Managed Services"
                  value={form.businessModels}
                  onChange={(e) => setForm((p) => ({ ...p, businessModels: e.target.value }))}
                />
              </div>

              <Textarea
                label="Business Requirements"
                rows={3}
                placeholder="Describe technical, operational, or organizational requirements for qualified prospects..."
                value={form.businessRequirements}
                onChange={(e) => setForm((p) => ({ ...p, businessRequirements: e.target.value }))}
              />

              <Textarea
                label="Customer Pain Points (one per line or comma-separated)"
                rows={3}
                placeholder="Manual document processing&#10;Disconnected CRM spreadsheets"
                value={form.customerPainPoints}
                onChange={(e) => setForm((p) => ({ ...p, customerPainPoints: e.target.value }))}
              />

              <Textarea
                label="Services Offered"
                rows={2}
                value={form.servicesOffered}
                onChange={(e) => setForm((p) => ({ ...p, servicesOffered: e.target.value }))}
              />

              <Input
                label="Disqualifiers (comma-separated)"
                value={form.disqualifiers}
                onChange={(e) => setForm((p) => ({ ...p, disqualifiers: e.target.value }))}
              />

              {/* 5-Criterion Lead Qualification Weights */}
              <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                    <Sliders className="h-3.5 w-3.5 text-cyan-400" />
                    Lead Qualification Scoring Weights (0–100 Engine)
                  </p>
                  <Badge tone="neutral">Total Weight: {qualWeightTotal} (auto-normalized to 100%)</Badge>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {QUAL_WEIGHT_FIELDS.map(([key, label, hint]) => (
                    <div key={key} className="space-y-1">
                      <Input
                        label={label}
                        type="number"
                        min={0}
                        max={100}
                        value={form.qualificationWeights[key]}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            qualificationWeights: {
                              ...p.qualificationWeights,
                              [key]: e.target.value,
                            },
                          }))
                        }
                      />
                      <p className="text-[10px] text-slate-500">{hint}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Phase 4 Deep Research Weights */}
              <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-4">
                <p className="text-xs font-semibold text-slate-200">
                  Deep Research Rubric Weights (Phase 4 Reports)
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {RESEARCH_WEIGHT_FIELDS.map(([key, label]) => (
                    <Input
                      key={key}
                      label={label}
                      type="number"
                      min={0}
                      max={100}
                      value={form.criteriaWeights[key]}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          criteriaWeights: {
                            ...p.criteriaWeights,
                            [key]: e.target.value,
                          },
                        }))
                      }
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div role="alert" className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-xs text-rose-300">
                  {error}
                </div>
              )}

              {savedBanner && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>ICP profile &amp; scoring weights saved to Supabase PostgreSQL.</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button type="submit" variant="primary" disabled={saving}>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving ICP...' : 'Save ICP Configuration'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Priority Classification & Scoring Guide */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Award className="h-4 w-4 text-emerald-400" />
                  Lead Priority Classification
                </CardTitle>
                <CardDescription>Deterministic score tiers applied after qualification</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-300">High Priority</span>
                  <Badge tone="success">80–100</Badge>
                </div>
                <p className="mt-1 text-slate-300">
                  Strong ICP industry, size, geography, and verified problem alignment. Prioritize immediately.
                </p>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-300">Medium Priority</span>
                  <Badge tone="warning">60–79</Badge>
                </div>
                <p className="mt-1 text-slate-300">
                  Qualified core fit with partial evidence gaps or moderate alignment. Enrich or review manually.
                </p>
              </div>
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-rose-300">Low Priority</span>
                  <Badge tone="danger">0–59</Badge>
                </div>
                <p className="mt-1 text-slate-300">
                  Weak ICP fit, disqualifier match, or insufficient verified company evidence.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Evidence Integrity Guardrail</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-slate-400">
              <p>
                Gemini evaluates only saved company data and verified public website sources. Missing employee counts, locations, or financials are explicitly surfaced as <strong className="text-slate-200">Missing Information</strong> and reduce the objective <strong className="text-slate-200">Evidence &amp; Completeness</strong> criterion score.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
