import clsx from 'clsx';
import { ageAndSex, fullName } from '../../utils/format.js';
import { Badge } from '../ui/Badge.jsx';

/** Name over MRN, the way a patient is identified in every table. */
export const PatientCell = ({ patient, detail }) => (
  <div className="min-w-0">
    <p className="font-semibold">{fullName(patient)}</p>
    <p className="text-xs text-on-surface-variant">
      <span className="data whitespace-nowrap">{patient?.mrn}</span>
      {ageAndSex(patient) && <span className="ml-2 whitespace-nowrap">{ageAndSex(patient)}</span>}
      {detail && <span className="ml-2">{detail}</span>}
    </p>
  </div>
);

/** Allergies in the error color; "none recorded" is deliberately different from "no allergies". */
export const AllergyTags = ({ allergies, className }) => (
  <div className={clsx('flex flex-wrap items-center gap-1.5', className)}>
    {allergies?.length > 0 ? (
      <>
        <span className="sr-only">Allergies:</span>
        {allergies.map((allergy) => (
          <Badge key={allergy} tone="danger" icon="warning">
            {allergy}
          </Badge>
        ))}
      </>
    ) : (
      <span className="text-sm text-on-surface-variant">No allergies recorded</span>
    )}
  </div>
);
