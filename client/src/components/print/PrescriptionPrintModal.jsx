import { ageAndSex, doctorName, formatDate, formatDay, fullName } from '../../utils/format.js';
import { AllergyTags } from '../shared/PatientIdentity.jsx';
import { DocumentFacts, PrintModal, SignatureLine } from './PrintModal.jsx';

export const PrescriptionPrintModal = ({ prescription, onClose, autoPrint }) => {
  const patient = prescription.patientId ?? {};
  const doctor = prescription.doctorId ?? {};
  const { diagnoses = [], followUpPlan } = prescription.encounterId ?? {};
  return (
    <PrintModal
      title="Prescription"
      documentTitle="Prescription"
      onClose={onClose}
      autoPrint={autoPrint}
      aside={
        <>
          <p className="text-sm font-semibold">{doctorName(doctor)}</p>
          <p>{doctor.qualification}</p>
          <p>
            License <span className="data">{doctor.licenseNumber || '—'}</span>
          </p>
        </>
      }
    >
      <DocumentFacts
        facts={[
          { label: 'Patient', value: `${fullName(patient)} (${ageAndSex(patient)})` },
          { label: 'MRN', value: patient.mrn, mono: true },
          { label: 'Prescription', value: prescription.prescriptionNumber, mono: true },
          { label: 'Issued', value: formatDate(prescription.issuedDate) },
        ]}
      />
      <section className="mb-5 flex flex-wrap items-center gap-3">
        <h2 className="font-semibold">Allergies</h2>
        <AllergyTags allergies={patient.allergies} />
      </section>
      {diagnoses.length > 0 && (
        <section className="mb-5">
          <h2 className="font-semibold">Diagnosis</h2>
          <p>{diagnoses.map(({ description }) => description).join(', ')}</p>
        </section>
      )}
      <table className="w-full border border-surface-container-high text-left text-sm">
        <thead>
          <tr className="bg-surface-container-low">
            {['Medicine', 'Dose', 'How often', 'For', 'Instructions'].map((heading) => (
              <th key={heading} scope="col" className="section-label px-3 py-2">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-container-high">
          {prescription.medications.map((medicine, index) => (
            <tr key={medicine._id ?? index}>
              <th scope="row" className="px-3 py-2 font-semibold">
                {medicine.name}
              </th>
              <td className="data whitespace-nowrap px-3 py-2">{medicine.dosage}</td>
              <td className="px-3 py-2">{medicine.frequency}</td>
              <td className="whitespace-nowrap px-3 py-2">{medicine.duration}</td>
              <td className="px-3 py-2">{medicine.instructions || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {[
        ["Doctor's advice", prescription.generalInstructions],
        ['Diet and lifestyle', prescription.dietaryAdvice],
        ['Please come back by', followUpPlan?.recommendedDate && formatDay(followUpPlan.recommendedDate)],
      ].map(
        ([heading, body]) =>
          body && (
            <section key={heading} className="mt-4">
              <h3 className="font-semibold">{heading}</h3>
              <p className="whitespace-pre-line">{body}</p>
            </section>
          )
      )}
      <section className="signatures mt-10 flex justify-end">
        <SignatureLine name={doctorName(doctor)} role="Prescriber" />
      </section>
    </PrintModal>
  );
};
