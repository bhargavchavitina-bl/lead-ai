import { useEffect, useState } from 'react';
import { Save, Target } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Input, Textarea } from '../ui/Input.jsx';
import { Modal } from '../ui/Modal.jsx';

const WEIGHT_FIELDS = [
  ['industryRelevance', 'Industry Relevance'],
  ['companySize', 'Company Size'],
  ['businessModel', 'Business Model'],
  ['operationalComplexity', 'Operational Complexity'],
  ['automationPotential', 'Automation Potential'],
  ['technologyReadiness', 'Technology Readiness'],
  ['potentialRoi', 'Potential ROI'],
  ['serviceAlignment', 'Service Alignment'],
];

const QUAL_WEIGHT_FIELDS = [
  ['industryRelevance', 'Industry Relevance'],
  ['companySize', 'Company Size'],
  ['locationRelevance', 'Location Relevance'],
  ['businessProblemAlignment', 'Problem Alignment'],
  ['evidenceCompleteness', 'Evidence Completeness'],
];

const splitList = (str) =>
  String(str || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export function IcpConfigModal({ isOpen, onClose, icpProfile, onSave }) {
  const [form, setForm] = useState({
    name: '',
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
    qualificationWeights: {
      industryRelevance: 25,
      companySize: 20,
      locationRelevance: 15,
      businessProblemAlignment: 25,
      evidenceCompleteness: 15,
    },
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!icpProfile) return;
    setForm({
      name: icpProfile.name || 'Default B2B Automation ICP',
      targetIndustries: (icpProfile.targetIndustries || []).join(', '),
      targetCompanySizes: (icpProfile.targetCompanySizes || []).join(', '),
      targetGeographies: (icpProfile.targetGeographies || []).join(', '),
      businessModels: (icpProfile.businessModels || []).join(', '),
      businessRequirements: icpProfile.businessRequirements || '',
      customerPainPoints: (icpProfile.customerPainPoints || []).join(', '),
      servicesOffered: icpProfile.servicesOffered || '',
      disqualifiers: (icpProfile.disqualifiers || []).join(', '),
      minHighFitScore: icpProfile.minHighFitScore ?? 80,
      minModerateFitScore: icpProfile.minModerateFitScore ?? 60,
      minLowFitScore: icpProfile.minLowFitScore ?? 40,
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
      qualificationWeights: {
        industryRelevance: icpProfile.qualificationWeights?.industryRelevance ?? 25,
        companySize: icpProfile.qualificationWeights?.companySize ?? 20,
        locationRelevance: icpProfile.qualificationWeights?.locationRelevance ?? 15,
        businessProblemAlignment: icpProfile.qualificationWeights?.businessProblemAlignment ?? 25,
        evidenceCompleteness: icpProfile.qualificationWeights?.evidenceCompleteness ?? 15,
      },
    });
  }, [icpProfile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const normalizedWeights = Object.fromEntries(
        Object.entries(form.criteriaWeights).map(([k, v]) => [k, Number(v) || 0])
      );
      const normalizedQualWeights = Object.fromEntries(
        Object.entries(form.qualificationWeights).map(([k, v]) => [k, Number(v) || 0])
      );
      await onSave({
        name: form.name.trim(),
        targetIndustries: splitList(form.targetIndustries),
        targetCompanySizes: splitList(form.targetCompanySizes),
        targetGeographies: splitList(form.targetGeographies),
        businessModels: splitList(form.businessModels),
        businessRequirements: form.businessRequirements.trim(),
        customerPainPoints: splitList(form.customerPainPoints),
        servicesOffered: form.servicesOffered.trim(),
        disqualifiers: splitList(form.disqualifiers),
        minHighFitScore: Number(form.minHighFitScore),
        minModerateFitScore: Number(form.minModerateFitScore),
        minLowFitScore: Number(form.minLowFitScore),
        criteriaWeights: normalizedWeights,
        qualificationWeights: normalizedQualWeights,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save ICP profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Configure Ideal Customer Profile (ICP)"
      subtitle="Customize target criteria, scoring weights, and classification thresholds saved to PostgreSQL"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="icp-config-form" disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save ICP Criteria'}
          </Button>
        </>
      }
    >
      <form id="icp-config-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="ICP Profile Name"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Target Industries (comma-separated)"
            value={form.targetIndustries}
            onChange={(e) => setForm((p) => ({ ...p, targetIndustries: e.target.value }))}
          />
          <Input
            label="Target Company Sizes"
            value={form.targetCompanySizes}
            onChange={(e) => setForm((p) => ({ ...p, targetCompanySizes: e.target.value }))}
          />
          <Input
            label="Target Geographies"
            value={form.targetGeographies}
            onChange={(e) => setForm((p) => ({ ...p, targetGeographies: e.target.value }))}
          />
          <Input
            label="Preferred Business Models"
            value={form.businessModels}
            onChange={(e) => setForm((p) => ({ ...p, businessModels: e.target.value }))}
          />
        </div>

        <Textarea
          label="Business Requirements"
          rows={2}
          value={form.businessRequirements}
          onChange={(e) => setForm((p) => ({ ...p, businessRequirements: e.target.value }))}
        />

        <Input
          label="Customer Pain Points (comma-separated)"
          value={form.customerPainPoints}
          onChange={(e) => setForm((p) => ({ ...p, customerPainPoints: e.target.value }))}
        />

        <Textarea
          label="Our AI Services & Value Proposition"
          rows={2}
          value={form.servicesOffered}
          onChange={(e) => setForm((p) => ({ ...p, servicesOffered: e.target.value }))}
        />

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Target className="h-3.5 w-3.5 text-emerald-400" />
            Lead Qualification Scoring Weights (0-100 Engine)
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {QUAL_WEIGHT_FIELDS.map(([key, label]) => (
              <Input
                key={key}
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
            ))}
          </div>
        </div>

        <Input
          label="Disqualifiers (comma-separated)"
          value={form.disqualifiers}
          onChange={(e) => setForm((p) => ({ ...p, disqualifiers: e.target.value }))}
        />

        <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Target className="h-3.5 w-3.5 text-cyan-400" />
            ICP Criteria Weights
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {WEIGHT_FIELDS.map(([key, label]) => (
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

        <div className="grid grid-cols-3 gap-3">
          <Input
            label="High Fit Min"
            type="number"
            min={50}
            max={100}
            value={form.minHighFitScore}
            onChange={(e) => setForm((p) => ({ ...p, minHighFitScore: e.target.value }))}
          />
          <Input
            label="Moderate Fit Min"
            type="number"
            min={25}
            max={95}
            value={form.minModerateFitScore}
            onChange={(e) => setForm((p) => ({ ...p, minModerateFitScore: e.target.value }))}
          />
          <Input
            label="Low Fit Min"
            type="number"
            min={0}
            max={90}
            value={form.minLowFitScore}
            onChange={(e) => setForm((p) => ({ ...p, minLowFitScore: e.target.value }))}
          />
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}
      </form>
    </Modal>
  );
}
