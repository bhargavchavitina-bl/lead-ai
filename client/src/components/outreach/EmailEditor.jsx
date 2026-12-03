import { Input, Textarea } from '../ui/Input.jsx';

export function EmailEditor({ recipient, subject, body, onChange }) {
  return (
    <div className="space-y-4">
      <Input
        label="Recipient Email"
        value={recipient}
        onChange={(e) => onChange('recipientEmail', e.target.value)}
      />
      <Input
        label="Subject Line"
        value={subject}
        onChange={(e) => onChange('subject', e.target.value)}
      />
      <Textarea
        label="Message Body (Simulated Draft)"
        rows={9}
        value={body}
        onChange={(e) => onChange('body', e.target.value)}
      />
    </div>
  );
}
