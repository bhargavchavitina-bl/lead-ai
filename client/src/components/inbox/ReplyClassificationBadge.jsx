import { Badge } from '../ui/Badge.jsx';

const CLASSIFICATION_TONE = {
  Interested: 'success',
  'Meeting Request': 'cyan',
  'Needs More Information': 'purple',
  Objection: 'warning',
  'Pricing Inquiry': 'info',
  'Information Request': 'purple',
  'Not Interested': 'neutral',
  Unsubscribe: 'danger',
  'Out of Office': 'warning',
  Unclear: 'warning',
};

export function ReplyClassificationBadge({ classification }) {
  return <Badge tone={CLASSIFICATION_TONE[classification] || 'neutral'}>{classification}</Badge>;
}
