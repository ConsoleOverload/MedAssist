import { useState } from 'react';
import { appointmentApi, dashboardApi } from '../../api/endpoints.js';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card, StatCard } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { ConfirmDialog } from '../../components/ui/Modal.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { APPOINTMENT_STATUS } from '../../constants/status.js';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatTime, fullName, plural } from '../../utils/format.js';
import { describeWait } from '../../utils/wait.js';
import { FollowUpList } from './FollowUpList.jsx';
import { QuickCheckIn } from './QuickCheckIn.jsx';


const Token = ({ number }) => (
  <span className="data inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-primary px-2 text-base font-bold text-on-primary">
    {number ?? '—'}
  </span>
);

export const ReceptionistDashboard = () => {
  const { data, loading, error, reload } = useApi('reception-desk', () => dashboardApi.getStats(), {
    topics: ['queue', 'billing'],
  });
  const { run, busy, isBusy } = useAction();
  const [confirming, setConfirming] = useState(null); // { visit, status }
  const kpis = data?.kpis ?? {};

  const changeStatus = async (visit, status, success) => {
    const isDone = await run(() => appointmentApi.updateStatus(visit._id, status), { key: visit._id, success });
    if (isDone) setConfirming(null);
    reload();
  };

  const patientColumn = { header: 'Patient', render: (v) => <PatientCell patient={v.patientId} detail={v.patientId?.phone} /> };
  const doctorColumn = {
    header: 'Doctor',
    render: (v) => (
      <>
        {doctorName(v.doctorId)}
        <span className="block text-xs text-on-surface-variant">{v.doctorId?.roomNumber}</span>
      </>
    ),
  };

  return (
    <>
      <PageHeader title="Check-in and queue" description="Check patients in, and send them to the doctor when it is their turn." />

      <div className="space-y-5">
        <QuickCheckIn onCheckedIn={reload} />

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Waiting now" value={kpis.inWaitingRoom} icon="groups" loading={loading} />
          <StatCard label="In consultation" value={kpis.inConsultation} icon="stethoscope" loading={loading} />
          <StatCard label="Visits today" value={kpis.appointmentsToday} icon="calendar_today" loading={loading} />
          <StatCard label="Unpaid invoices" value={kpis.pendingInvoices} icon="receipt_long" loading={loading} />
        </div>

        <Card
          title="Waiting room"
          subtitle={data ? plural(data.waitingQueue.length, 'patient') + ' in the clinic' : undefined}
          icon="groups"
          flush
        >
          <DataTable
            rows={data?.waitingQueue}
            loading={loading}
            error={error}
            onRetry={reload}
            empty={{
              icon: 'event_seat',
              title: 'Nobody is waiting',
              description: 'Patients appear here once they are checked in.',
            }}
            columns={[
              {
                header: 'Token',
                render: (v) => (
                  <div className="flex items-center gap-3">
                    <Token number={v.queueNumber} />
                    <span className="md:hidden">
                      <PatientCell patient={v.patientId} />
                    </span>
                  </div>
                ),
              },
              { ...patientColumn, className: 'max-md:hidden' },
              doctorColumn,
              { header: 'Checked in', render: (v) => <span className="data">{formatTime(v.checkInTime)}</span> },
              {
                header: 'Status',
                render: (v) => (
                  <>
                    <StatusPill map={APPOINTMENT_STATUS} status={v.status} />
                    {describeWait(v.wait) && (
                      <span className="mt-1 block text-xs text-on-surface-variant">{describeWait(v.wait)}</span>
                    )}
                  </>
                ),
              },
              {
                align: 'right',
                render: (v) =>
                  v.status === 'arrived' ? (
                    <Button
                      size="sm"
                      isLoading={busy === v._id}
                      onClick={() =>
                        changeStatus(v, 'in-consultation', `${fullName(v.patientId)} was sent in.`)
                      }
                    >
                      Send in
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setConfirming({ visit: v, status: 'completed' })}>
                      Mark completed
                    </Button>
                  ),
              },
            ]}
          />
        </Card>

        <FollowUpList />

        <Card title="Expected today" subtitle="Booked patients who have not arrived yet" icon="event" flush>
          <DataTable
            rows={data?.expectedToday}
            loading={loading}
            error={error}
            onRetry={reload}
            empty={{ icon: 'event_available', title: 'No more bookings for today' }}
            columns={[
              { header: 'Time', render: (v) => <span className="data font-semibold">{v.startTime}</span> },
              patientColumn,
              doctorColumn,
              { header: 'Reason', render: (v) => v.reason },
              {
                align: 'right',
                render: (v) => (
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Button variant="ghost" size="sm" onClick={() => setConfirming({ visit: v, status: 'no-show' })}>
                      No-show
                    </Button>
                    <Button
                      size="sm"
                      isLoading={busy === v._id}
                      onClick={() => changeStatus(v, 'arrived', `${fullName(v.patientId)} is checked in.`)}
                    >
                      Check in
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      </div>

      {confirming && (
        <ConfirmDialog
          title={confirming.status === 'completed' ? 'Mark this visit as completed?' : 'Mark as a no-show?'}
          confirmLabel={confirming.status === 'completed' ? 'Mark completed' : 'Mark no-show'}
          isLoading={isBusy}
          onClose={() => setConfirming(null)}
          onConfirm={() => changeStatus(confirming.visit, confirming.status, 'Visit updated.')}
        >
          <p className="font-semibold text-on-surface">{fullName(confirming.visit.patientId)}</p>
          <p>
            {confirming.status === 'completed'
              ? 'The patient leaves the queue. Visits normally complete by themselves when the doctor signs the notes.'
              : 'The time slot becomes free. If the patient arrives later, check them in as a walk-in.'}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
};
