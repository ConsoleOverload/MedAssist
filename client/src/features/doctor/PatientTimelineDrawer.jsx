import { patientApi } from '../../api/endpoints.js';
import { AllergyTags } from '../../components/shared/PatientIdentity.jsx';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { AsyncContent, EmptyState, Skeleton } from '../../components/ui/Feedback.jsx';
import { Icon } from '../../components/ui/Icon.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import {
  APPOINTMENT_STATUS,
  ENCOUNTER_STATUS,
  LAB_FLAG,
  LAB_STATUS,
  PRESCRIPTION_STATUS,
} from '../../constants/status.js';
import { useApi } from '../../hooks/useApi.js';
import { ageAndSex, formatDate, formatDay, fullName } from '../../utils/format.js';

const EVENT_TYPES = {
  appointment: { icon: 'event', statuses: APPOINTMENT_STATUS },
  encounter: { icon: 'clinical_notes', statuses: ENCOUNTER_STATUS },
  prescription: { icon: 'medication', statuses: PRESCRIPTION_STATUS },
  laboratory: { icon: 'biotech', statuses: LAB_STATUS },
};

const EventDetails = ({ event }) => (
  <div className="mt-1 space-y-1 text-sm">
    {event.diagnoses?.map((diagnosis) => (
      <p key={diagnosis._id ?? diagnosis.code}>
        <span className="data text-xs font-semibold">{diagnosis.code}</span> {diagnosis.description}
      </p>
    ))}
    {event.soapNotes?.assessment && (
      <p className="whitespace-pre-line text-on-surface-variant">{event.soapNotes.assessment}</p>
    )}
    {event.medications?.map((medicine, index) => (
      <p key={medicine._id ?? index}>
        {medicine.name} <span className="data text-xs">{medicine.dosage}</span>, {medicine.frequency}
      </p>
    ))}
    {event.results
      ?.filter((result) => result.flag !== 'normal')
      .map((result, index) => (
        <p key={result._id ?? index} className="flex flex-wrap items-center gap-2">
          {result.parameter}
          <span className="data font-semibold">
            {result.value} {result.unit}
          </span>
          <StatusPill map={LAB_FLAG} status={result.flag} />
        </p>
      ))}
  </div>
);

export const PatientTimelineDrawer = ({ patient, onClose }) => {
  const timeline = useApi(['timeline', patient._id], (options) => patientApi.getTimeline(patient._id, options));
  return (
    <Modal
      side="right"
      title={fullName(patient)}
      subtitle={
        <>
          <span className="data">{patient.mrn}</span>, {ageAndSex(patient)}, born {formatDay(patient.dateOfBirth)}
        </>
      }
      onClose={onClose}
    >
      <AllergyTags allergies={patient.allergies} className="mb-5" />
      <AsyncContent request={timeline} skeleton={<Skeleton count={5} className="h-16" />}>
        {(events) =>
          events.length === 0 ? (
            <EmptyState icon="history" title="No history yet" />
          ) : (
            <ol className="space-y-5 border-l-2 border-surface-container-high pl-5">
              {events.map((event) => {
                const { icon, statuses } = EVENT_TYPES[event.eventType];
                const format = event.eventType === 'appointment' ? formatDay : formatDate;
                return (
                  <li key={`${event.eventType}-${event.id}`} className="relative">
                    <span className="absolute -left-[34px] top-0 flex h-6 w-6 items-center justify-center rounded-full bg-surface-container text-primary">
                      <Icon name={icon} className="!text-[16px]" />
                    </span>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{event.title}</p>
                      <StatusPill map={statuses} status={event.status} />
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {format(event.date)}, {event.doctor}
                    </p>
                    <EventDetails event={event} />
                  </li>
                );
              })}
            </ol>
          )
        }
      </AsyncContent>
    </Modal>
  );
};
