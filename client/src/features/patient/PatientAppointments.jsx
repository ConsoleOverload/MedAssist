import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { appointmentApi } from '../../api/endpoints.js';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { ConfirmDialog } from '../../components/ui/Modal.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { APPOINTMENT_STATUS } from '../../constants/status.js';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDay } from '../../utils/format.js';
import { BookVisitModal } from './BookVisitModal.jsx';

const CancelVisitDialog = ({ visit, onClose, onCancelled }) => {
  const { run, isBusy } = useAction();
  const [reason, setReason] = useState('');

  const cancel = async () => {
    const isDone = await run(() => appointmentApi.updateStatus(visit._id, 'cancelled', { cancellationReason: reason }), {
      success: 'Your visit is cancelled.',
    });
    if (isDone) onCancelled();
  };

  return (
    <ConfirmDialog title="Cancel this visit?" confirmLabel="Cancel visit" tone="danger" isLoading={isBusy} onClose={onClose} onConfirm={cancel}>
      <p className="font-semibold text-on-surface">
        {doctorName(visit.doctorId)}, {formatDay(visit.appointmentDate)} at <span className="data">{visit.startTime}</span>
      </p>
      <p>The time becomes free for someone else.</p>
      <Input label="Reason (optional)" value={reason} onChange={(event) => setReason(event.target.value)} />
    </ConfirmDialog>
  );
};

export const PatientAppointments = () => {
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState(null);
  const { data, loading, error, reload } = useApi(
    ['my-appointments', page],
    (options) => appointmentApi.list({ page, limit: 20 }, options),
    { topics: ['notifications'] }
  );
  const isBooking = params.has('book');
  const bookButton = <Button icon="add" onClick={() => setParams({ book: 1 })}>Book a visit</Button>;

  return (
    <>
      <PageHeader title="My appointments" description="Your past and upcoming visits." actions={bookButton} />
      <Card flush>
        <DataTable
          rows={data?.items}
          meta={data?.meta}
          onPageChange={setPage}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'event', title: 'No visits yet', action: bookButton }}
          columns={[
            {
              header: 'Date',
              render: (visit) => (
                <>
                  <p className="font-semibold">{formatDay(visit.appointmentDate)}</p>
                  <p className="data text-xs text-on-surface-variant">
                    {visit.startTime} to {visit.endTime}
                  </p>
                </>
              ),
            },
            {
              header: 'Doctor',
              render: (visit) => (
                <>
                  {doctorName(visit.doctorId)}
                  <span className="block text-xs text-on-surface-variant">{visit.doctorId?.departmentId?.name}</span>
                </>
              ),
            },
            { header: 'Reason', render: (visit) => visit.reason },
            { header: 'Reference', render: (visit) => <span className="data text-xs">{visit.appointmentNumber}</span> },
            { header: 'Status', render: (visit) => <StatusPill map={APPOINTMENT_STATUS} status={visit.status} /> },
            {
              align: 'right',
              render: (visit) =>
                visit.status === 'booked' && (
                  <Button variant="outline" size="sm" onClick={() => setCancelling(visit)}>
                    Cancel visit
                  </Button>
                ),
            },
          ]}
        />
      </Card>
      {isBooking && (
        <BookVisitModal
          onClose={() => setParams({}, { replace: true })}
          onBooked={() => {
            setParams({}, { replace: true });
            reload();
          }}
        />
      )}
      {cancelling && (
        <CancelVisitDialog
          visit={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={() => {
            setCancelling(null);
            reload();
          }}
        />
      )}
    </>
  );
};
