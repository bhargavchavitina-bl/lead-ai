import { Badge } from '../ui/Badge.jsx';

const STATUS_TONES = {
  New: 'info',
  Researching: 'cyan',
  Qualified: 'success',
  Unqualified: 'neutral',
  Contacted: 'purple',
  Interested: 'success',
  Meeting: 'cyan',
  Closed: 'success',
  Suppressed: 'danger',
};

export function LeadStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status] || 'neutral'}>{status}</Badge>;
}
