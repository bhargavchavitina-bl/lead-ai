import { RotateCcw, Search } from 'lucide-react';
import { LEAD_STATUSES } from '../../utils/constants.js';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

export function LeadFilters({
  search,
  onSearchChange,
  industry,
  onIndustryChange,
  country,
  onCountryChange,
  status,
  onStatusChange,
  qualificationStatus = 'all',
  onQualificationChange,
  priority = 'all',
  onPriorityChange,
  minScore,
  onMinScoreChange,
  sortBy,
  onSortByChange,
  industries,
  countries,
  onReset,
}) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800/90 bg-[#0f1629] p-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative lg:col-span-2">
        <label className="mb-1.5 block text-xs font-medium text-slate-300">Search</label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Company, contact, role..."
            className="w-full rounded-lg border border-slate-800 bg-[#0b1120] py-2 pr-3 pl-8 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/40 focus:outline-none"
          />
        </div>
      </div>

      <Select
        label="Industry"
        value={industry}
        onChange={(e) => onIndustryChange(e.target.value)}
        options={[{ value: 'all', label: 'All Industries' }, ...industries.map((i) => ({ value: i, label: i }))]}
      />

      <Select
        label="Country"
        value={country}
        onChange={(e) => onCountryChange(e.target.value)}
        options={[{ value: 'all', label: 'All Countries' }, ...countries.map((c) => ({ value: c, label: c }))]}
      />

      <Select
        label="Status"
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
        options={[{ value: 'all', label: 'All Statuses' }, ...LEAD_STATUSES.map((s) => ({ value: s, label: s }))]}
      />

      {onQualificationChange && (
        <Select
          label="Qualification"
          value={qualificationStatus}
          onChange={(e) => onQualificationChange(e.target.value)}
          options={[
            { value: 'all', label: 'All' },
            { value: 'QUALIFIED', label: 'Qualified' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'UNQUALIFIED', label: 'Unqualified' },
          ]}
        />
      )}

      {onPriorityChange && (
        <Select
          label="Priority"
          value={priority}
          onChange={(e) => onPriorityChange(e.target.value)}
          options={[
            { value: 'all', label: 'All Priorities' },
            { value: 'HIGH_PRIORITY', label: 'High Priority (80+)' },
            { value: 'MEDIUM_PRIORITY', label: 'Medium Priority (60-79)' },
            { value: 'LOW_PRIORITY', label: 'Low Priority (0-59)' },
          ]}
        />
      )}

      <Select
        label="Min Score"
        value={minScore}
        onChange={(e) => onMinScoreChange(e.target.value)}
        options={[
          { value: '0', label: 'Any Score' },
          { value: '60', label: '60+' },
          { value: '75', label: '75+' },
          { value: '85', label: '85+' },
        ]}
      />

      <div className="flex items-end gap-2 lg:col-span-2">
        <div className="flex-1">
          <Select
            label="Sort"
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value)}
            options={[
              { value: 'score_desc', label: 'Score (High)' },
              { value: 'score_asc', label: 'Score (Low)' },
              { value: 'priority_desc', label: 'Priority (High-Low)' },
              { value: 'priority_asc', label: 'Priority (Low-High)' },
              { value: 'company_asc', label: 'Company (A-Z)' },
              { value: 'recent', label: 'Last Activity' },
            ]}
          />
        </div>
        <Button variant="outline" size="md" onClick={onReset} title="Reset filters" aria-label="Reset filters">
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
