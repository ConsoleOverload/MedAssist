import { doctorName, formatDateTime, formatDay, fullName } from '../../utils/format.js';
import { LabResultsTable } from '../shared/LabResultsTable.jsx';
import { DocumentFacts, PrintModal, SignatureLine } from './PrintModal.jsx';

export const LabReportPrintModal = ({ report, onClose }) => {
  const patient = report.patientId ?? {};
  return (
    <PrintModal
      title="Lab report"
      documentTitle="Laboratory report"
      onClose={onClose}
      aside={
        <>
          <p className="data font-semibold">{report.orderNumber}</p>
          <p className="text-on-surface-variant">
            {report.releasedAt ? `Released ${formatDateTime(report.releasedAt)}` : 'Not yet released to the patient'}
          </p>
        </>
      }
    >
      <DocumentFacts
        facts={[
          { label: 'Patient', value: fullName(patient) },
          { label: 'MRN', value: patient.mrn, mono: true },
          { label: 'Date of birth', value: formatDay(patient.dateOfBirth), mono: true },
          { label: 'Ordered by', value: doctorName(report.doctorId) },
          { label: 'Accession ID', value: report.accessionNumber, mono: true },
          { label: 'Specimen', value: report.sampleType },
          { label: 'Collected', value: formatDateTime(report.sampleCollectedAt) },
          { label: 'Reported', value: formatDateTime(report.resultsEnteredAt) },
        ]}
      />
      <section>
        <h2 className="mb-2 font-semibold">
          {report.testName} <span className="data text-xs text-on-surface-variant">{report.testCode}</span>
        </h2>
        <LabResultsTable results={report.results} />
      </section>
      {report.technicianNotes && (
        <section className="mt-4">
          <h3 className="font-semibold">Laboratory remarks</h3>
          <p className="whitespace-pre-line">{report.technicianNotes}</p>
        </section>
      )}
      <section className="signatures mt-10 flex justify-between gap-6">
        <SignatureLine name={report.resultsEnteredBy?.name ?? '—'} role="Results entered by" />
        <SignatureLine name={report.verifiedBy?.name ?? '—'} role={`Verified ${formatDateTime(report.verifiedAt)}`} />
      </section>
    </PrintModal>
  );
};
