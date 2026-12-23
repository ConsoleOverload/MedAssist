import { appointmentApi } from '../../api/index.js';
import { AllergyTags, PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Button, Card, DataTable, PageHeader, StatusPill } from '../../components/ui/index.js';
import { APPOINTMENT_STATUS } from '../../constants/status.js';
import { useApi } from '../../hooks/useApi.js';
import { formatTime } from '../../utils/format.js';
import { useOpenVisit } from './useOpenVisit.js';

const POLL_MS = 15000;

export const DoctorQueue = () => {
  const { data, loading, error, reload } = useApi('waiting-room', appointmentApi.getQueue, { pollMs: POLL_MS });
  const { openVisit, busy } = useOpenVisit();

  return (
    <>
      <PageHeader title="Waiting room" description="Checked-in patients in token order. Updates by itself." />
      <Card flush>
        <DataTable
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'event_seat', title: 'Nobody is waiting', description: 'Checked-in patients appear here.' }}
          columns={[
            {
              header: 'Token',
              render: (visit) => (
                <span className="data inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-primary px-2 text-base font-bold text-on-primary">
                  {visit.queueNumber ?? '—'}
                </span>
              ),
            },
            { header: 'Patient', render: (visit) => <PatientCell patient={visit.patientId} /> },
            { header: 'Reason', render: (visit) => visit.reason },
            { header: 'Allergies', render: (visit) => <AllergyTags allergies={visit.patientId?.allergies} className="max-md:justify-end" /> },
            { header: 'Checked in', render: (visit) => <span className="data">{formatTime(visit.checkInTime)}</span> },
            { header: 'Status', render: (visit) => <StatusPill map={APPOINTMENT_STATUS} status={visit.status} /> },
            {
              align: 'right',
              render: (visit) => (
                <Button
                  size="sm"
                  icon={visit.status === 'arrived' ? 'campaign' : undefined}
                  isLoading={busy === visit._id}
                  onClick={() => openVisit(visit)}
                >
                  {visit.status === 'arrived' ? 'Call in' : 'Open chart'}
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
};
