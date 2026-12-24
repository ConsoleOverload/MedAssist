import { useState } from 'react';
import { AllergyTags, PatientCell } from '../../../components/shared/PatientIdentity.jsx';
import { StatusPill } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { DataTable } from '../../../components/ui/DataTable.jsx';
import { FilterTabs } from '../../../components/ui/Page.jsx';
import { APPOINTMENT_STATUS } from '../../../constants/status.js';
import { formatTime } from '../../../utils/format.js';

const FILTERS = [
  { value: 'all', label: 'All', statuses: null },
  { value: 'waiting', label: 'Waiting', statuses: ['arrived'] },
  { value: 'in-room', label: 'In room', statuses: ['in-consultation'] },
  { value: 'booked', label: 'Not arrived', statuses: ['booked'] },
  { value: 'done', label: 'Done', statuses: ['completed'] },
];

const ACTIONS = {
  arrived: { label: 'Call in', variant: 'primary', icon: 'campaign' },
  'in-consultation': { label: 'Open chart', variant: 'primary' },
  booked: { label: 'Start early', variant: 'outline' },
  completed: { label: 'View notes', variant: 'outline' },
};

export const TodayTable = ({ visits, onOpen, isRunning }) => {
  const [filter, setFilter] = useState('all');
  const matching = (statuses) => (statuses ? visits.filter((visit) => statuses.includes(visit.status)) : visits);
  const active = FILTERS.find(({ value }) => value === filter);

  return (
    <Card
      title="Schedule"
      icon="list_alt"
      flush
      action={
        <FilterTabs
          label="Filter patients"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map(({ value, label, statuses }) => ({ value, label, count: matching(statuses).length }))}
        />
      }
    >
      <DataTable
        rows={matching(active.statuses)}
        empty={{
          icon: 'event_available',
          title: visits.length === 0 ? 'No visits booked today' : 'Nobody in this group right now',
        }}
        columns={[
          {
            header: 'Time',
            render: (visit) => (
              <>
                <span className="data font-semibold">{visit.startTime}</span>
                {visit.queueNumber && (
                  <span className="block whitespace-nowrap text-xs text-on-surface-variant max-md:ml-2 max-md:inline">Token {visit.queueNumber}</span>
                )}
              </>
            ),
          },
          { header: 'Patient', render: (visit) => <PatientCell patient={visit.patientId} /> },
          {
            header: 'Reason',
            className: 'max-w-xs',
            render: (visit) => (
              <>
                {visit.reason}
                {visit.patientId?.allergies?.length > 0 && (
                  <AllergyTags allergies={visit.patientId.allergies} className="mt-1 max-md:justify-end" />
                )}
              </>
            ),
          },
          {
            header: 'Status',
            render: (visit) => (
              <>
                <StatusPill map={APPOINTMENT_STATUS} status={visit.status} />
                {visit.status === 'arrived' && (
                  <span className="mt-1 block text-xs text-on-surface-variant">Since {formatTime(visit.checkInTime)}</span>
                )}
              </>
            ),
          },
          {
            align: 'right',
            render: (visit) => {
              const action = ACTIONS[visit.status];
              return (
                action && (
                  <Button
                    size="sm"
                    variant={action.variant}
                    icon={action.icon}
                    isLoading={isRunning(visit._id)}
                    onClick={() => onOpen(visit)}
                  >
                    {action.label}
                  </Button>
                )
              );
            },
          },
        ]}
      />
    </Card>
  );
};
