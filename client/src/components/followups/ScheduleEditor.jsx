import { useEffect, useState } from 'react';
import { FOLLOW_UP_STATUSES } from '../../utils/constants.js';
import { Button } from '../ui/Button.jsx';
import { Input, Textarea } from '../ui/Input.jsx';
import { Modal } from '../ui/Modal.jsx';
import { Select } from '../ui/Select.jsx';

export function ScheduleEditor({ followUp, onClose, onSave }) {
  const [scheduledDate, setScheduledDate] = useState('');
  const [status, setStatus] = useState('Scheduled');
  const [subject, setSubject] = useState('');
  const [messagePreview, setMessagePreview] = useState('');

  useEffect(() => {
    if (followUp) {
      setScheduledDate(followUp.scheduledDate);
      setStatus(followUp.status);
      setSubject(followUp.subject);
      setMessagePreview(followUp.messagePreview);
    }
  }, [followUp]);

  if (!followUp) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(followUp.id, { scheduledDate, status, subject, messagePreview });
    onClose();
  };

  return (
    <Modal
      isOpen={Boolean(followUp)}
      onClose={onClose}
      title="Edit Follow-up Schedule"
      subtitle={`${followUp.leadName} (${followUp.company}) — Step #${followUp.followUpNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="schedule-editor-form">
            Save Schedule
          </Button>
        </>
      }
    >
      <form id="schedule-editor-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Scheduled Date"
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
          />
          <Select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={FOLLOW_UP_STATUSES}
          />
        </div>
        <Input
          label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
        <Textarea
          label="Message Preview"
          rows={4}
          value={messagePreview}
          onChange={(e) => setMessagePreview(e.target.value)}
        />
      </form>
    </Modal>
  );
}
