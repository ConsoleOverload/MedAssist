import { attentionApi, dashboardApi } from '../../api/endpoints.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, StatCard } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useFeatures } from '../../hooks/useFeatures.js';
import { doctorName, money } from '../../utils/format.js';

export const AdminDashboard = () => {
  const { data, loading, error, reload } = useApi('admin-dashboard', () => dashboardApi.getStats(), {
    topics: ['queue'],
  });
  const kpis = data?.kpis ?? {};
  const { missedCare } = useFeatures();
  const attention = useApi(missedCare ? 'attention' : null, attentionApi.list, { topics: ['queue'] });
  const overdue = attention.data?.counts;
  const accuracy = data?.waitAccuracy;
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
      {(overdue || accuracy) && (
        <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {overdue && (
            <>
              <StatCard
                label="Critical results not signed"
                value={overdue.criticalResults}
                icon="warning"
                tone={overdue.criticalResults > 0 ? 'danger' : 'default'}
              />
              <StatCard label="Earlier visits not signed" value={overdue.unsignedVisits} icon="draw" />
              <StatCard label="Follow-ups not booked" value={overdue.followUps} icon="call" />
            </>
          )}
          {accuracy && (
            <StatCard
              label="Wait estimates"
              value={accuracy.typicalErrorMinutes === undefined ? '—' : `±${accuracy.typicalErrorMinutes} min`}
              hint={accuracy.typicalErrorMinutes === undefined ? 'Still learning' : 'Typical error'}
              icon="schedule"
            />
          )}
        </div>
      )}
      <Card title="Today by doctor" subtitle="Number of visits at each stage" icon="stethoscope" flush>
        <DataTable
          rows={data?.workload}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'stethoscope', title: 'No doctors yet', description: 'Add one under Accounts and roles.' }}
          columns={[
            {
              header: 'Doctor',
              render: ({ doctor }) => (
                <>
                  <p className="font-semibold">{doctorName(doctor)}</p>
                  <p className="text-xs text-on-surface-variant">
                    {doctor.departmentId?.name}, {doctor.roomNumber}
                  </p>
                </>
              ),
            },
            { header: 'Not arrived', align: 'right', className: 'data', render: (row) => row.booked },
            { header: 'Waiting', align: 'right', className: 'data', render: (row) => row.waiting },
            { header: 'In consultation', align: 'right', className: 'data', render: (row) => row.inConsultation },
            { header: 'Completed', align: 'right', className: 'data', render: (row) => row.completed },
          ]}
        />
      </Card>
    </>
  );
};
