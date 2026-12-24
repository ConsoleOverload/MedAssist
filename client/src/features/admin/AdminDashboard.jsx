import { attentionApi, dashboardApi } from '../../api/endpoints.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { MetricStrip } from '../../components/ui/Metrics.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { LOCALE } from '../../constants/clinic.js';
import { useApi } from '../../hooks/useApi.js';
import { useFeatures } from '../../hooks/useFeatures.js';
import { doctorName, money } from '../../utils/format.js';
import { DailyBars } from './DailyBars.jsx';

export const AdminDashboard = () => {
  const { data, loading, error, reload } = useApi('admin-dashboard', dashboardApi.getStats, {
    topics: ['queue'],
  });
  const kpis = data?.kpis ?? {};
  const { missedCare } = useFeatures();
  const attention = useApi(missedCare ? 'attention' : null, attentionApi.list, { topics: ['queue'] });
  const overdue = attention.data?.counts;
  const accuracy = data?.waitAccuracy;
  const isConnected = data?.system.database === 'connected';

  const stats = [
    { label: 'Visits today', value: kpis.appointmentsToday, hint: `${kpis.completedToday ?? 0} completed` },
    { label: 'Waiting now', value: kpis.arrivedQueue, hint: `${kpis.inConsultation ?? 0} in consultation` },
    { label: 'Patients', value: kpis.totalPatients?.toLocaleString(LOCALE), hint: 'Registered' },
    { label: 'Payments collected', value: money(kpis.totalRevenue), hint: 'All time' },
    { label: 'Doctors', value: kpis.activeDoctors, hint: `${kpis.departments ?? 0} departments` },
  ];
  const checks = [
    ...(overdue
      ? [
          {
            label: 'Critical results not signed',
            value: overdue.criticalResults,
            tone: overdue.criticalResults > 0 ? 'danger' : undefined,
          },
          { label: 'Earlier visits not signed', value: overdue.unsignedVisits },
          { label: 'Follow-ups not booked', value: overdue.followUps },
        ]
      : []),
    ...(accuracy
      ? [
          {
            label: 'Wait estimates, typical error',
            value: accuracy.typicalErrorMinutes === undefined ? 'Learning' : `±${accuracy.typicalErrorMinutes} min`,
          },
        ]
      : []),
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
      <MetricStrip className="mb-4" loading={loading} items={stats} />
      {checks.length > 0 && <MetricStrip className="mb-4" items={checks} />}
      {data?.trend && (
        <section
          aria-label="Last 14 days"
          className="mb-4 flex flex-wrap gap-px overflow-hidden rounded-xl border border-surface-container-high bg-surface-container-high"
        >
          <DailyBars title="Visits" rows={data.trend.map(({ date, visits }) => ({ date, value: visits }))} />
          <DailyBars
            title="Payments received"
            format={money}
            rows={data.trend.map(({ date, collected }) => ({ date, value: collected }))}
          />
        </section>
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
