import { useState } from 'react';
import { appointmentApi } from '../../api/endpoints.js';
import { SlotPicker } from '../../components/shared/SlotPicker.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useRequestId } from '../../hooks/useRequestId.js';
import { formatDay, todayISO } from '../../utils/format.js';

export const BookVisitModal = ({ onClose, onBooked }) => {
  const { run, isBusy } = useAction();
  const { withId } = useRequestId();
  const [slot, setSlot] = useState({ doctorId: '', date: todayISO(), startTime: '' });
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);

  const onSubmit = async (event) => {
    event.preventDefault();
    const found = {
      doctorId: slot.doctorId ? null : 'Choose a doctor',
      startTime: slot.startTime || !slot.doctorId ? null : 'Choose a time',
      reason: reason.trim() ? null : 'Tell the doctor briefly why you are coming',
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    const isDone = await run(
      () =>
        appointmentApi.book(
          withId({
            doctorId: slot.doctorId,
            appointmentDate: slot.date,
            startTime: slot.startTime,
            reason,
          })
        ),
      {
        success: `Your visit is booked for ${formatDay(slot.date)} at ${slot.startTime}.`,
        onError: (error) => {
          if (error.status === 409) {
            setSlot((previous) => ({ ...previous, startTime: '' }));
            setRefreshKey((key) => key + 1);
          }
          return false;
        },
      }
    );
    if (isDone) onBooked();
  };

  return (
    <Modal
      title="Book a visit"
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="book-form" isLoading={isBusy}>
            {slot.startTime ? `Book ${slot.startTime}` : 'Book visit'}
          </Button>
        </>
      }
    >
      <form id="book-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <SlotPicker value={slot} errors={errors} refreshKey={refreshKey} onChange={setSlot} />
        <Input
          label="Reason for your visit"
          required
          placeholder="e.g. Cough that will not go away"
          value={reason}
          error={errors.reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </form>
    </Modal>
  );
};
