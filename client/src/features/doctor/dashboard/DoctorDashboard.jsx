import { dashboardApi, patientApi } from '../../../api/endpoints.js';
import { Card } from '../../../components/ui/Card.jsx';
import { AsyncContent, EmptyState, Skeleton } from '../../../components/ui/Feedback.jsx';
import { PageHeader } from '../../../components/ui/Page.jsx';
import { LOCALE } from '../../../constants/clinic.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { useOpenVisit } from '../useOpenVisit.js';
import { ActiveVisitCard } from './ActiveVisitCard.jsx';
import { CareSummaryRail } from './CareSummaryRail.jsx';
import { CaseloadBar } from './CaseloadBar.jsx';
import { NeedsAttention } from './NeedsAttention.jsx';
import { PendingApprovals } from './PendingApprovals.jsx';
import { TodayTable } from './TodayTable.jsx';

/** Whoever is in the room; otherwise the longest-waiting patient; otherwise the next booking. */
const findActiveVisit = (visits) => {
  const byToken = (a, b) => (a.queueNumber ?? Infinity) - (b.queueNumber ?? Infinity);
  return (
    visits.find((visit) => visit.status === 'in-consultation') ??
    visits.filter((visit) => visit.status === 'arrived').sort(byToken)[0] ??
    visits.find((visit) => visit.status === 'booked')
  );
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
};

export const DoctorDashboard = () => {
  const { user } = useAuth();
  const dashboard = useApi('doctor-dashboard', dashboardApi.getStats, {
    topics: ['queue', 'lab'],
  });
  const { openVisit, isRunning } = useOpenVisit();

  const visits = dashboard.data?.todayAppointments ?? [];
  const activeVisit = findActiveVisit(visits);
  const patientId = activeVisit?.patientId?._id;
  const careSummary = useApi(patientId ? ['care-summary', patientId] : null, (options) =>
    patientApi.getCareSummary(patientId, options)
  );
  const count = (status) => visits.filter((visit) => visit.status === status).length;

  return (
    <>
      <PageHeader
        title="Today's patients"
        description={`${greeting()}, ${user.name}. ${new Date().toLocaleDateString(LOCALE, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}`}
      />
      <AsyncContent
        request={dashboard}
        skeleton={
          <div className="space-y-5">
            <Skeleton className="h-24" />
            <Skeleton className="h-72" />
          </div>
        }
      >
        {({ kpis, pendingApprovals }) => (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-5">
              <CaseloadBar
                counts={{
                  completed: count('completed'),
                  inRoom: count('in-consultation'),
                  waiting: count('arrived'),
                  booked: count('booked'),
                }}
              />
              {activeVisit ? (
                <ActiveVisitCard
                  visit={activeVisit}
                  careSummary={careSummary.data}
                  onOpen={openVisit}
                  isOpening={isRunning(activeVisit._id)}
                />
              ) : (
                <Card>
                  <EmptyState
                    icon="event_available"
                    title="No patients waiting"
                    description="When reception checks someone in for you, they appear here."
                  />
                </Card>
              )}
              <TodayTable visits={visits} onOpen={openVisit} isRunning={isRunning} />
            </div>
            <div className="space-y-5">
              <NeedsAttention />
              <PendingApprovals
                orders={pendingApprovals}
                total={kpis.pendingLabVerifications}
                onChanged={dashboard.reload}
              />
              {activeVisit && <CareSummaryRail request={careSummary} patient={activeVisit.patientId} />}
            </div>
          </div>
        )}
      </AsyncContent>
    </>
  );
};
