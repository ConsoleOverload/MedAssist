import { AllergyTags } from '../../../components/shared/PatientIdentity.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Icon } from '../../../components/ui/Icon.jsx';
import { ageAndSex, ageFrom, formatDateTime, formatDay, fullName } from '../../../utils/format.js';
import { ElapsedTime } from '../ElapsedTime.jsx';
import { VitalsRibbon } from '../VitalsRibbon.jsx';

const Heading = ({ visit }) => {
  const room = visit.doctorId?.roomNumber;
  if (visit.status !== 'in-consultation') {
    return (
      <>
        <span className="font-semibold">Next patient</span>
        <span className="text-sm">
          {visit.status === 'arrived' ? `Waiting, token ${visit.queueNumber ?? '—'}` : `Booked for ${visit.startTime}`}
        </span>
      </>
    );
  }
  return (
    <>
      <span className="flex items-center gap-2 font-semibold">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-tertiary-fixed" />
        In consultation{room && `, ${room}`}
      </span>
      {visit.consultationStartTime && (
        <span className="flex items-center gap-1.5 text-sm">
          <Icon name="timer" className="!text-[18px]" />
          <span className="sr-only">Time in room</span>
          <ElapsedTime since={visit.consultationStartTime} />
        </span>
      )}
    </>
  );
};

/** The patient in the room, or the next one up. `careSummary` supplies vitals from earlier visits. */
export const ActiveVisitCard = ({ visit, careSummary, onOpen, isOpening }) => {
  const patient = visit.patientId;
  const todaysVitals = visit.encounter?.vitals;
  const hasTodaysVitals = Object.keys(todaysVitals ?? {}).length > 0;
  const previous = careSummary?.latestVitals;
  const vitals = hasTodaysVitals ? todaysVitals : previous?.values;

  return (
    <Card flush className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-primary px-5 py-2 text-on-primary">
        <Heading visit={visit} />
      </div>
      <div className="space-y-4 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{fullName(patient)}</h2>
            <p className="text-sm text-on-surface-variant">
              <span className="data font-semibold text-on-surface">{patient?.mrn}</span>
              <span className="mx-2">{ageAndSex(patient)}</span>
              Born <span className="data">{formatDay(patient?.dateOfBirth)}</span>
            </p>
            <p className="mt-2 text-sm">
              <span className="text-on-surface-variant">Reason: </span>
              <span className="font-medium">{visit.reason}</span>
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-on-surface-variant">Allergies</p>
            <AllergyTags allergies={patient?.allergies} className="max-w-xs" />
          </div>
        </div>

        <div>
          <VitalsRibbon vitals={vitals} age={ageFrom(patient?.dateOfBirth)} />
          {!hasTodaysVitals && previous && (
            <p className="mt-2 text-xs text-on-surface-variant">
              From an earlier visit on {formatDateTime(previous.recordedAt)}. Nothing recorded today yet.
            </p>
          )}
        </div>

        <Button size="lg" icon="clinical_notes" isLoading={isOpening} onClick={() => onOpen(visit)}>
          {visit.status === 'in-consultation' ? 'Open chart' : 'Call in and open chart'}
        </Button>
      </div>
    </Card>
  );
};
