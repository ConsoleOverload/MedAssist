import { useCallback, useEffect, useRef, useState } from 'react';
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
import { useDebounce } from '../../../hooks/useDebounce.js';
import { useFeatures } from '../../../hooks/useFeatures.js';
import { useRequestId } from '../../../hooks/useRequestId.js';
import { ageFrom, formatDateTime, formatTime, fullName, plural } from '../../../utils/format.js';
import { VitalsRibbon } from '../VitalsRibbon.jsx';
import { AiSummaryCard } from './AiSummaryCard.jsx';
import { LabOrderCard } from './LabOrderCard.jsx';
import { PatientBanner } from './PatientBanner.jsx';
import { PrescriptionCard } from './PrescriptionCard.jsx';
import { SafetyNotice } from './SafetyNotice.jsx';
import { SoapNotes } from './SoapNotes.jsx';
import { VitalsForm } from './VitalsForm.jsx';
import { useAutosave } from './useAutosave.js';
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
  followUpPlan: {
    recommendedDate: encounter.followUpPlan?.recommendedDate?.slice(0, 10) ?? '',
    instructions: encounter.followUpPlan?.instructions ?? '',
  },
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

const SaveStatus = ({ state, savedAt }) => {
  if (state === 'saving') return 'Saving…';
  if (state === 'unsaved') return 'Saving in a moment';
  if (state === 'failed') return <span className="font-semibold text-error">Not saved yet. Trying again.</span>;
  if (state === 'conflict') return <span className="font-semibold text-error">Not saved</span>;
  return savedAt ? `Saved at ${formatTime(savedAt)}` : 'Notes save by themselves';
};

export const EncounterEditor = ({ encounter, onReload }) => {
  const navigate = useNavigate();
  const { run, busy, isBusy } = useAction();
  const { _id: encounterId, patientId: patient } = encounter;

  const [status, setStatus] = useState(encounter.status);
  const [notes, setNotes] = useState(() => toNotes(encounter));
  const [summary, setSummary] = useState(encounter.aiSummary);
  const [medications, setMedications] = useState([{ ...EMPTY_MEDICATION }]);
  const [advice, setAdvice] = useState('');
  const [dialog, setDialog] = useState(null); // 'complete' | 'leave'
  const { withId, done } = useRequestId();
  const revision = useRef(encounter.revision ?? 0);

  const issued = useApi(['encounter-prescriptions', encounterId], () => prescriptionApi.list({ encounterId }));
  const orderedLabs = useApi(['encounter-labs', encounterId], () => labApi.list({ encounterId }));

  const { rxSafety } = useFeatures();
  const medicineNames = useDebounce(
    medications
      .map(({ name }) => name.trim())
      .filter((name) => name.length >= 3)
      .join('\n'),
    400
  );
  const safetyCheck = useApi(rxSafety && medicineNames ? ['safety', patient._id, medicineNames] : null, () =>
    prescriptionApi.checkSafety(patient._id, medicineNames.split('\n'))
  );

  const isSigned = status !== 'draft';
  const newMedications = medications.filter((medicine) => !isBlank(medicine));
  const saveNotes = useCallback(
    async (content, { isAutosave }) => {
      const saved = await encounterApi.saveDraft(encounterId, {
        ...content,
        revision: revision.current,
        isAutosave,
      });
      revision.current = saved.revision;
    },
    [encounterId]
  );
  const autosave = useAutosave(notes, saveNotes, { enabled: !isSigned });
  const hasUnsavedWork = autosave.isDirty || newMedications.length > 0;

  useEffect(() => {
    if (!hasUnsavedWork) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedWork]);

  const updateNotes = (changes) => setNotes((previous) => ({ ...previous, ...changes }));

  const issuePrescription = async () => {
    await prescriptionApi.create(
      withId({
        encounterId,
        patientId: patient._id,
        medications: newMedications,
        generalInstructions: advice,
      })
    );
    done();
    // Cleared straight away so that nothing below can ever issue the same medicines twice.
    setMedications([{ ...EMPTY_MEDICATION }]);
    setAdvice('');
    issued.reload();
  };

  const generateSummary = async () => {
    await autosave.flush();
    setSummary(await encounterApi.generateSummary(encounterId));
  };

  const completeVisit = async () => {
    await autosave.flush();
    if (newMedications.length > 0) await issuePrescription();
    await encounterApi.finalize(encounterId, revision.current);
    setStatus('finalized');
    navigate('/doctor/dashboard');
  };

  /** Continues from the newer version on the server, keeping what is on this screen. */
  const keepMine = async () => {
    revision.current = (await encounterApi.getByAppointment(encounter.appointmentId)).revision ?? 0;
    autosave.resume();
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
              safetyCheck={rxSafety ? safetyCheck : null}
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
            <SaveStatus state={autosave.state} savedAt={autosave.savedAt} />
            {newMedications.length > 0 && `, ${plural(newMedications.length, 'medicine')} not issued yet`}
          </p>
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
              {newMedications.length > 0 && rxSafety && <SafetyNotice check={safetyCheck} />}
              {newMedications.length > 0 && !rxSafety && patient.allergies?.length > 0 && (
                <Alert title="Check against allergies">{patient.allergies.join(', ')}</Alert>
              )}
              <p>Your notes are signed and locked, and {fullName(patient)} leaves the queue.</p>
            </>
          )}
        </ConfirmDialog>
      )}
      {autosave.state === 'conflict' && (
        <ConfirmDialog
          title="These notes were changed somewhere else"
          confirmLabel="Keep my version"
          cancelLabel="Load the other version"
          isLoading={isBusy}
          onClose={null}
          onCancel={onReload}
          onConfirm={() => run(keepMine)}
        >
          <p>Another tab or person saved different notes for this visit while you were writing.</p>
          <p>Keeping your version replaces theirs. Loading theirs discards what you typed since your last save.</p>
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
          <p>Your last few seconds of notes, and medicines you have not issued, will be lost.</p>
        </ConfirmDialog>
      )}
    </>
  );
};
