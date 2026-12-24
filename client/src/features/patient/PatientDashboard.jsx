import { Link } from 'react-router-dom';
import { dashboardApi } from '../../api/endpoints.js';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { buttonClass } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { AsyncContent, EmptyState } from '../../components/ui/Feedback.jsx';
import { MetricStrip } from '../../components/ui/Metrics.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { APPOINTMENT_STATUS } from '../../constants/status.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDay, money, plural } from '../../utils/format.js';
import { MyWaitCard } from './MyWaitCard.jsx';

const toMetrics = ({ upcomingCount, activePrescriptions, releasedLabReports, unpaidInvoices, amountDue } = {}) => [
  { label: 'Upcoming visits', value: upcomingCount, to: '/patient/appointments' },
  { label: 'Active prescriptions', value: activePrescriptions, to: '/patient/prescriptions' },
  { label: 'Lab reports', value: releasedLabReports, to: '/patient/lab-reports' },
  {
    label: 'Amount due',
    value: money(amountDue),
    hint: unpaidInvoices > 0 ? plural(unpaidInvoices, 'unpaid bill') : 'Nothing to pay',
    to: '/patient/invoices',
  },
];

export const PatientDashboard = () => {
  const { user } = useAuth();
  const dashboard = useApi('patient-dashboard', dashboardApi.getStats, {
    topics: ['notifications'],
  });

  return (
    <>
      <PageHeader
        title={`Hello, ${user.patientProfile?.firstName ?? user.name}`}
        description={
          user.patientProfile?.mrn && (
            <>
              Your record number is <span className="data font-semibold">{user.patientProfile.mrn}</span>
            </>
          )
        }
        actions={
          <Link to="/patient/appointments?book=1" className={buttonClass()}>
            Book a visit
          </Link>
        }
      />
      <MyWaitCard />
      <MetricStrip className="mb-5" loading={dashboard.loading} items={toMetrics(dashboard.data?.kpis)} />
      <Card title="Your next visits" icon="event" flush>
        <AsyncContent request={dashboard}>
          {({ upcomingAppointments }) =>
            upcomingAppointments.length === 0 ? (
              <EmptyState
                icon="event"
                title="No visits booked"
                description="Choose a doctor and a time that suits you."
                action={
                  <Link to="/patient/appointments?book=1" className={buttonClass({ variant: 'tonal' })}>
                    Book a visit
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-surface-container">
                {upcomingAppointments.map((visit) => (
                  <li key={visit._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-semibold">
                        {formatDay(visit.appointmentDate, { weekday: 'long', month: 'long', day: 'numeric' })} at{' '}
                        <span className="data">{visit.startTime}</span>
                      </p>
                      <p className="text-sm text-on-surface-variant">
                        {doctorName(visit.doctorId)}, {visit.doctorId?.departmentId?.name}, {visit.doctorId?.roomNumber}
                      </p>
                      <p className="text-sm text-on-surface-variant">{visit.reason}</p>
                    </div>
                    <StatusPill map={APPOINTMENT_STATUS} status={visit.status} />
                  </li>
                ))}
              </ul>
            )
          }
        </AsyncContent>
      </Card>
    </>
  );
};
