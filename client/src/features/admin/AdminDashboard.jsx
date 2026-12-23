import { dashboardApi } from '../../api/index.js';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Badge, Card, DataTable, PageHeader, StatCard, StatusPill } from '../../components/ui/index.js';
import { APPOINTMENT_STATUS } from '../../constants/status.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDay, money } from '../../utils/format.js';

export const AdminDashboard = () => {
  const { data, loading, error, reload } = useApi('admin-dashboard', () => dashboardApi.getStats(), { pollMs: 60000 });
  const kpis = data?.kpis ?? {};
  const isConnected = data?.system.database === 'connected';

  const stats = [
    { label: 'Visits today', value: kpis.appointmentsToday, hint: `${kpis.completedToday ?? 0} completed`, icon: 'calendar_today' },
    { label: 'Waiting now', value: kpis.arrivedQueue, hint: `${kpis.inConsultation ?? 0} in consultation`, icon: 'groups' },
    { label: 'Patients', value: kpis.totalPatients?.toLocaleString(), icon: 'folder_shared' },
    { label: 'Payments collected', value: money(kpis.totalRevenue), hint: 'All time', icon: 'payments' },
    { label: 'Doctors', value: kpis.activeDoctors, hint: `${kpis.departments ?? 0} departments`, icon: 'stethoscope' },
  ];

  return (
    <>
      <PageHeader
        title="Clinic overview"
        description="Live figures from today's records."
        actions={
          data && (
            <>
              <Badge tone={isConnected ? 'success' : 'danger'} icon="database">
                {isConnected ? 'Database connected' : 'Database offline'}
              </Badge>
              <Badge icon="auto_awesome">Summaries: {data.system.aiProvider}</Badge>
            </>
          )
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map((stat) => (
          <StatCard key={stat.label} loading={loading} {...stat} />
        ))}
      </div>
      <Card title="Latest appointments" icon="event" flush>
        <DataTable
          rows={data?.recentAppointments}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'event', title: 'No appointments yet' }}
          columns={[
            { header: 'Patient', render: (visit) => <PatientCell patient={visit.patientId} /> },
            {
              header: 'Doctor',
              render: (visit) => (
                <>
                  {doctorName(visit.doctorId)}
                  <span className="block text-xs text-on-surface-variant">{visit.doctorId?.departmentId?.name}</span>
                </>
              ),
            },
            {
              header: 'When',
              render: (visit) => (
                <>
                  {formatDay(visit.appointmentDate)} <span className="data">{visit.startTime}</span>
                </>
              ),
            },
            { header: 'Status', render: (visit) => <StatusPill map={APPOINTMENT_STATUS} status={visit.status} /> },
          ]}
        />
      </Card>
    </>
  );
};
