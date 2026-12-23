import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { encounterApi, labApi, prescriptionApi } from '../../../api/index.js';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  PageHeader,
  StatusPill,
} from '../../../components/ui/index.js';
import { EMPTY_MEDICATION } from '../../../constants/clinical.js';
import { ENCOUNTER_STATUS } from '../../../constants/status.js';
import { useAction } from '../../../hooks/useAction.js';
import { useApi } from '../../../hooks/useApi.js';
import { ageFrom, formatDateTime, fullName, plural } from '../../../utils/format.js';
import { VitalsRibbon } from '../VitalsRibbon.jsx';
import { AiSummaryCard } from './AiSummaryCard.jsx';
import { LabOrderCard } from './LabOrderCard.jsx';
import { PatientBanner } from './PatientBanner.jsx';
import { PrescriptionCard } from './PrescriptionCard.jsx';
import { SoapNotes } from './SoapNotes.jsx';
import { VitalsForm } from './VitalsForm.jsx';
import { VITAL_FIELDS } from './vitalFields.js';

const toNotes = (encounter) => ({
  vitals: Object.fromEntries(VITAL_FIELDS.map(({ name }) => [name, encounter.vitals?.[name] ?? ''])),
  chiefComplaint: encounter.chiefComplaint ?? '',
  soapNotes: {
    subjective: encounter.soapNotes?.subjective ?? '',
    objective: encounter.soapNotes?.objective ?? '',
    assessment: encounter.soapNotes?.assessment ?? '',
    plan: encounter.soapNotes?.plan ?? '',
  },
  diagnoses: encounter.diagnoses ?? [],
});

const toNumbers = (vitals) =>
  Object.fromEntries(
    Object.entries(vitals)
      .filter(([, value]) => value !== '' && value !== null)
      .map(([name, value]) => [name, Number(value)])
  );

const isBlank = (medicine) => Object.values(medicine).every((value) => !String(value).trim());
const isUnfinished = (medicine) =>
  !isBlank(medicine) && ['name', 'dosage', 'frequency', 'duration'].some((field) => !medicine[field].trim());

export const EncounterEditor = ({ encounter }) => {
  const navigate = useNavigate();
  const { run, busy, isBusy } = useAction();
  const { _id: encounterId, patientId: patient } = encounter;

  const [status, setStatus] = useState(encounter.status);
  const [notes, setNotes] = useState(() => toNotes(encounter));
  const [savedNotes, setSavedNotes] = useState(() => JSON.stringify(toNotes(encounter)));
  const [summary, setSummary] = useState(encounter.aiSummary);
  const [medications, setMedications] = useState([{ ...EMPTY_MEDICATION }]);
  const [advice, setAdvice] = useState('');
  const [dialog, setDialog] = useState(null); // 'complete' | 'leave'

  const issued = useApi(['encounter-prescriptions', encounterId], () => prescriptionApi.list({ encounterId }));
  const orderedLabs = useApi(['encounter-labs', encounterId], () => labApi.list({ encounterId }));

  const isSigned = status !== 'draft';
  const newMedications = medications.filter((medicine) => !isBlank(medicine));
  const hasUnsavedNotes = !isSigned && JSON.stringify(notes) !== savedNotes;
  const hasUnsavedWork = hasUnsavedNotes || newMedications.length > 0;

  useEffect(() => {
    if (!hasUnsavedWork) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedWork]);

  const updateNotes = (changes) => setNotes((previous) => ({ ...previous, ...changes }));

  const saveNotes = async () => {
    await encounterApi.saveDraft(encounterId, notes);
    setSavedNotes(JSON.stringify(notes));
  };

  const issuePrescription = async () => {
    await prescriptionApi.create({
      encounterId,
      patientId: patient._id,
      medications: newMedications,
      generalInstructions: advice,
    });
    // Cleared straight away so that nothing below can ever issue the same medicines twice.
    setMedications([{ ...EMPTY_MEDICATION }]);
    setAdvice('');
    issued.reload();
  };

  const generateSummary = async () => {
    await saveNotes();
    setSummary(await encounterApi.generateSummary(encounterId));
  };

  const completeVisit = async () => {
    await saveNotes();
    if (newMedications.length > 0) await issuePrescription();
    await encounterApi.finalize(encounterId);
    setStatus('finalized');
    navigate('/doctor/dashboard');
  };

  const canPrescribe = newMedications.length > 0 && !newMedications.some(isUnfinished);
  const problem = !notes.chiefComplaint.trim()
    ? 'Enter the chief complaint before signing.'
    : !notes.soapNotes.assessment.trim() && notes.diagnoses.length === 0
      ? 'Enter an assessment or a diagnosis before signing.'
      : newMedications.some(isUnfinished)
        ? 'Finish or remove the incomplete medicine before signing.'
        : null;

  return (
    <>
      <PageHeader
        title="Visit notes"
        description={
          <>
            <span className="data">{encounter.encounterNumber}</span>, {formatDateTime(encounter.encounterDate)}
          </>
        }
        actions={
          <>
            <StatusPill map={ENCOUNTER_STATUS} status={status} />
            <Button
              variant="outline"
              icon="arrow_back"
              onClick={() => (hasUnsavedWork ? setDialog('leave') : navigate('/doctor/dashboard'))}
            >
              Back to today
            </Button>
          </>
        }
      />

      <div className="space-y-5">
        <PatientBanner patient={patient} />
        {isSigned && (
          <Alert tone="success" icon="lock" title="This visit is signed">
            {encounter.finalizedBy?.name && `Signed by ${encounter.finalizedBy.name}, `}
            {encounter.finalizedAt && formatDateTime(encounter.finalizedAt)}. The notes can no longer be edited.
          </Alert>
        )}

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="min-w-0 space-y-5">
            <Card title="Vitals" icon="monitor_heart">
              <VitalsRibbon vitals={toNumbers(notes.vitals)} age={ageFrom(patient.dateOfBirth)} />
              {!isSigned && <VitalsForm vitals={notes.vitals} onChange={(vitals) => updateNotes({ vitals })} />}
            </Card>
            <SoapNotes notes={notes} onChange={updateNotes} disabled={isSigned} />
          </div>

          <div className="min-w-0 space-y-5">
            <PrescriptionCard
              patient={patient}
              issued={issued}
              medications={medications}
              onChange={setMedications}
              advice={advice}
              onAdviceChange={setAdvice}
              canIssue={canPrescribe}
              isBusy={isBusy}
              isIssuing={busy === 'prescribe'}
              onIssue={() => run(issuePrescription, { key: 'prescribe', success: 'Prescription issued.' })}
            />
            <LabOrderCard encounterId={encounterId} patientId={patient._id} ordered={orderedLabs} />
            <AiSummaryCard
              summary={summary}
              isSigned={status === 'finalized'}
              isBusy={isBusy}
              busy={busy}
              onGenerate={() => run(generateSummary, { key: 'summary' })}
              onApprove={(text) =>
                run(async () => setSummary(await encounterApi.approveSummary(encounterId, text)), {
                  key: 'approve',
                  success: 'Summary approved.',
                })
              }
            />
          </div>
        </div>
      </div>

      {!isSigned && (
        <div className="sticky bottom-0 z-20 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-surface-container-high bg-surface-container-lowest px-4 py-3 shadow-raised sm:-mx-6 sm:px-6">
          <p role="status" className="mr-auto text-sm text-on-surface-variant">
            {hasUnsavedNotes ? 'You have unsaved notes' : 'Notes saved'}
            {newMedications.length > 0 && `, ${plural(newMedications.length, 'medicine')} not issued yet`}
          </p>
          <Button
            variant="outline"
            disabled={!hasUnsavedNotes || isBusy}
            isLoading={busy === 'save'}
            onClick={() => run(saveNotes, { key: 'save', success: 'Notes saved.' })}
          >
            Save notes
          </Button>
          <Button variant="success" icon="draw" disabled={isBusy} onClick={() => setDialog('complete')}>
            {newMedications.length > 0 ? 'Prescribe and complete visit' : 'Sign and complete visit'}
          </Button>
        </div>
      )}

      {dialog === 'complete' && (
        <ConfirmDialog
          title="Sign and complete this visit?"
          confirmLabel="Sign and complete"
          tone="success"
          disabled={Boolean(problem)}
          isLoading={busy === 'complete'}
          onClose={() => setDialog(null)}
          onConfirm={() => run(completeVisit, { key: 'complete', success: `${fullName(patient)}'s visit is complete.` })}
        >
          {problem ? (
            <Alert>{problem}</Alert>
          ) : (
            <>
              {newMedications.length > 0 && (
                <div className="rounded-lg bg-surface-container-low p-3 text-on-surface">
                  <p className="font-semibold">
                    Prescription with {plural(newMedications.length, 'medicine')} will be issued
                  </p>
                  <ul className="mt-1">
                    {newMedications.map((medicine, index) => (
                      <li key={index}>
                        {medicine.name} <span className="data text-xs">{medicine.dosage}</span>, {medicine.frequency},{' '}
                        {medicine.duration}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {newMedications.length > 0 && patient.allergies?.length > 0 && (
                <Alert title="Check against allergies">{patient.allergies.join(', ')}</Alert>
              )}
              <p>Your notes are signed and locked, and {fullName(patient)} leaves the queue.</p>
            </>
          )}
        </ConfirmDialog>
      )}
      {dialog === 'leave' && (
        <ConfirmDialog
          title="Leave without saving?"
          confirmLabel="Leave without saving"
          tone="danger"
          onClose={() => setDialog(null)}
          onConfirm={() => navigate('/doctor/dashboard')}
        >
          <p>Notes you have not saved, and medicines you have not issued, will be lost.</p>
        </ConfirmDialog>
      )}
    </>
  );
};
