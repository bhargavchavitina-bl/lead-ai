import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card.jsx';

export function ChartCard({ title, description, actions, children, heightClass = 'h-72' }) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-0.5">{description}</CardDescription>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </CardHeader>
      <CardContent>
        <div className={`w-full ${heightClass}`}>{children}</div>
      </CardContent>
    </Card>
  );
}
