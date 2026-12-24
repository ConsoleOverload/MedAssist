import { Button } from '../../../components/ui/Button.jsx';
import { Alert } from '../../../components/ui/Feedback.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { formatDay, fullName } from '../../../utils/format.js';
import { SafetyNotice } from './SafetyNotice.jsx';

const Line = ({ label, children }) => (
  <div>
    <dt className="text-sm text-on-surface-variant">{label}</dt>
    <dd className="text-base font-medium">{children}</dd>
  </div>
);

/** One last look at the visit before it is signed, with printing in the same step. */
export const FinishDialog = ({
  patient,
  notes,
  medicines,
  hasPrescription,
  hasDraftSummary,
  safetyCheck,
  isBusy,
  isRunning,
  onClose,
  onFinish,
}) => {
  const { diagnoses, soapNotes, followUpPlan } = notes;
  return (
    <Modal
      title={`Finish ${fullName(patient)}'s visit?`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" size="lg" disabled={isBusy} onClick={onClose}>
            Go back
          </Button>
          <Button
            variant={hasPrescription ? 'outline' : 'success'}
            size="lg"
            icon={hasPrescription ? undefined : 'draw'}
            disabled={isBusy}
            isLoading={isRunning('sign')}
            onClick={() => onFinish({ print: false })}
          >
            {hasPrescription ? 'Sign only' : 'Sign'}
          </Button>
          {hasPrescription && (
            <Button
              variant="success"
              size="lg"
              icon="print"
              disabled={isBusy}
              isLoading={isRunning('print')}
              onClick={() => onFinish({ print: true })}
            >
              Sign and print
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <dl className="space-y-3">
          <Line label="Complaint">{notes.chiefComplaint}</Line>
          <Line label="Diagnosis">
            {diagnoses.map(({ description }) => description).join(', ') || soapNotes.assessment}
          </Line>
          <Line label="Medicines">
            {medicines.length > 0 ? (
              <ul>
                {medicines.map(({ rowId, name, dosage, frequency, duration, instructions }) => (
                  <li key={rowId}>
                    {name} {dosage},{' '}
                    <span className="font-normal">
                      {[frequency, duration, instructions].filter(Boolean).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            ) : hasPrescription ? (
              'Already issued in this visit'
            ) : (
              'None'
            )}
          </Line>
          <Line label="See again">
            {followUpPlan.recommendedDate ? `By ${formatDay(followUpPlan.recommendedDate)}` : 'Not needed'}
          </Line>
        </dl>
        {medicines.length > 0 &&
          (safetyCheck ? (
            <SafetyNotice check={safetyCheck} />
          ) : (
            patient.allergies?.length > 0 && (
              <Alert title="Check against allergies">{patient.allergies.join(', ')}</Alert>
            )
          ))}
        {hasDraftSummary && (
          <Alert tone="attention" icon="auto_awesome" title="The AI summary is not approved">
            The patient will not see it. To include it, go back and approve it first.
          </Alert>
        )}
        <p className="text-sm text-on-surface-variant">After signing, the notes can no longer be edited.</p>
      </div>
    </Modal>
  );
};
