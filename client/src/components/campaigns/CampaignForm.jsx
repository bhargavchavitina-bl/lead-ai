import { useEffect, useState } from 'react';
import { CAMPAIGN_STATUSES } from '../../utils/constants.js';
import { Button } from '../ui/Button.jsx';
import { Input, Textarea } from '../ui/Input.jsx';
import { Modal } from '../ui/Modal.jsx';
import { Select } from '../ui/Select.jsx';

const EMPTY_FORM = {
  name: '',
  description: '',
  targetIndustry: 'FinTech & SaaS',
  targetCountry: 'United States',
  companySize: '50-500',
  leadScoreThreshold: 75,
  dailyEmailLimit: 25,
  outreachGoal: '',
  emailTone: 'Consultative',
  followUpCount: 3,
  followUpDelayDays: 3,
  status: 'Draft',
};

export function CampaignForm({ isOpen, onClose, initialData, onSubmit }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialData) {
      setForm({ ...EMPTY_FORM, ...initialData });
    } else {
      setForm(EMPTY_FORM);
    }
    setError('');
  }, [initialData, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.description.trim() || !form.outreachGoal.trim()) {
      setError('Campaign name, description, and outreach goal are required.');
      return;
    }
    onSubmit({
      ...form,
      leadScoreThreshold: Number(form.leadScoreThreshold) || 70,
      dailyEmailLimit: Number(form.dailyEmailLimit) || 20,
      followUpCount: Number(form.followUpCount) || 2,
      followUpDelayDays: Number(form.followUpDelayDays) || 3,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Edit Campaign' : 'Create New Campaign'}
      subtitle="Configure targeting, scoring thresholds, and outreach limits"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="campaign-form">
            {initialData ? 'Save Changes' : 'Create Campaign'}
          </Button>
        </>
      }
    >
      <form id="campaign-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Campaign Name"
            placeholder="e.g. Q1 Enterprise FinOps"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
            options={
              initialData
                ? CAMPAIGN_STATUSES
                : CAMPAIGN_STATUSES.filter((s) => s !== 'Active')
            }
          />
        </div>

        <Textarea
          label="Description"
          rows={2}
          placeholder="Describe target ICP pain points and campaign focus..."
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Target Industry"
            value={form.targetIndustry}
            onChange={(e) => setForm((p) => ({ ...p, targetIndustry: e.target.value }))}
          />
          <Input
            label="Target Country"
            value={form.targetCountry}
            onChange={(e) => setForm((p) => ({ ...p, targetCountry: e.target.value }))}
          />
          <Input
            label="Company Size"
            value={form.companySize}
            onChange={(e) => setForm((p) => ({ ...p, companySize: e.target.value }))}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Lead Score Threshold"
            type="number"
            min={0}
            max={100}
            value={form.leadScoreThreshold}
            onChange={(e) => setForm((p) => ({ ...p, leadScoreThreshold: e.target.value }))}
          />
          <Input
            label="Daily Email Limit"
            type="number"
            min={1}
            max={200}
            value={form.dailyEmailLimit}
            onChange={(e) => setForm((p) => ({ ...p, dailyEmailLimit: e.target.value }))}
          />
          <Select
            label="Email Tone"
            value={form.emailTone}
            onChange={(e) => setForm((p) => ({ ...p, emailTone: e.target.value }))}
            options={[
              'Consultative',
              'Direct & Analytical',
              'Executive Brief',
              'ROI-Driven',
              'Empathetic & Compliance-Focused',
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <Input
              label="Follow-up Count"
              type="number"
              min={0}
              max={6}
              value={form.followUpCount}
              onChange={(e) => setForm((p) => ({ ...p, followUpCount: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-1">
            <Input
              label="Delay Between Follow-ups (Days)"
              type="number"
              min={1}
              max={30}
              value={form.followUpDelayDays}
              onChange={(e) => setForm((p) => ({ ...p, followUpDelayDays: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-1">
            <Input
              label="Outreach Goal"
              placeholder="e.g. Book 10 demos"
              value={form.outreachGoal}
              onChange={(e) => setForm((p) => ({ ...p, outreachGoal: e.target.value }))}
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}
      </form>
    </Modal>
  );
}
