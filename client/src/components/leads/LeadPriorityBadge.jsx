import { Badge } from '../ui/Badge.jsx';

const PRIORITY_META = {
  HIGH_PRIORITY: { label: 'High Priority', tone: 'success' },
  MEDIUM_PRIORITY: { label: 'Medium Priority', tone: 'warning' },
  LOW_PRIORITY: { label: 'Low Priority', tone: 'danger' },
};

export function LeadPriorityBadge({ priorityLevel, score }) {
  const resolved =
    priorityLevel && PRIORITY_META[priorityLevel]
      ? priorityLevel
      : Number(score) >= 80
        ? 'HIGH_PRIORITY'
        : Number(score) >= 60
          ? 'MEDIUM_PRIORITY'
          : 'LOW_PRIORITY';
  const meta = PRIORITY_META[resolved] || PRIORITY_META.LOW_PRIORITY;
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
