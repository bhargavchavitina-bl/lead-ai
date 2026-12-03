import { Badge } from '../ui/Badge.jsx';

export function LeadScoreBadge({ score }) {
  const tone =
    score >= 85 ? 'success' : score >= 70 ? 'cyan' : score >= 55 ? 'warning' : 'danger';

  return <Badge tone={tone}>{score}/100</Badge>;
}
