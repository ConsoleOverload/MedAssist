import { AllergyTags } from '../../../components/shared/PatientIdentity.jsx';
import { ageAndSex, formatDay, fullName } from '../../../utils/format.js';

const Fact = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-xs text-on-surface-variant">{label}</dt>
    <dd className="text-sm font-medium">{children}</dd>
  </div>
);

/** Stays visible at the top of the page while scrolling, so the right patient is never in doubt. */
export const PatientBanner = ({ patient }) => {
  const conditions = patient.medicalHistory?.join(', ') || 'None recorded';
  return (
    <section
      aria-label="Patient"
      className="sticky top-16 z-20 rounded-xl border border-surface-container-high bg-surface-container-lowest px-5 py-3 shadow-card max-md:static"
    >
      <dl className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <div>
          <dt className="sr-only">Name</dt>
          <dd className="text-lg font-bold leading-tight">{fullName(patient)}</dd>
          <dd className="data text-sm text-on-surface-variant">{patient.mrn}</dd>
        </div>
        <Fact label="Age and date of birth">
          {ageAndSex(patient)}, <span className="data">{formatDay(patient.dateOfBirth)}</span>
        </Fact>
        <Fact label="Blood group">
          <span className="data">{patient.bloodGroup || 'Unknown'}</span>
        </Fact>
        <Fact label="Allergies">
          <AllergyTags allergies={patient.allergies} />
        </Fact>
        <Fact label="Known conditions">
          <span className="block max-w-xs truncate" title={conditions}>
            {conditions}
          </span>
        </Fact>
      </dl>
    </section>
  );
};
