import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { encounterApi, labApi, prescriptionApi } from '../../../api/endpoints.js';
import { PrescriptionPrintModal } from '../../../components/print/PrescriptionPrintModal.jsx';
import { StatusPill } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Alert } from '../../../components/ui/Feedback.jsx';
import { Input } from '../../../components/ui/Form.jsx';
import { ConfirmDialog } from '../../../components/ui/Modal.jsx';
import { PageHeader } from '../../../components/ui/Page.jsx';
import { ENCOUNTER_STATUS } from '../../../constants/status.js';
import { useAction } from '../../../hooks/useAction.js';
import { useApi } from '../../../hooks/useApi.js';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { useFeatures } from '../../../hooks/useFeatures.js';
import { useRequestId } from '../../../hooks/useRequestId.js';
import { ageFrom, formatDateTime, formatTime, fullName, plural } from '../../../utils/format.js';
import { VitalsRibbon } from '../VitalsRibbon.jsx';
import { AiSummary } from './AiSummary.jsx';
import { DetailedNotes } from './DetailedNotes.jsx';
import { DiagnosisPicker } from './DiagnosisPicker.jsx';
import { FinishDialog } from './FinishDialog.jsx';
import { FollowUpFields } from './FollowUpFields.jsx';
import { LabOrders } from './LabOrders.jsx';
import { MoreSection } from './MoreSection.jsx';
import { PatientBanner } from './PatientBanner.jsx';
import { PrescriptionCard } from './PrescriptionCard.jsx';
import { VitalsForm } from './VitalsForm.jsx';
import { missingFrom, toMedication } from './medicineRows.js';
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

const SaveStatus = ({ state, savedAt }) => {
  if (state === 'saving') return 'Saving…';
  if (state === 'unsaved') return 'Saving in a moment';
  if (state === 'failed') return <span className="font-semibold text-error">Not saved yet. Trying again.</span>;
  if (state === 'conflict') return <span className="font-semibold text-error">Not saved</span>;
  return savedAt ? `Saved at ${formatTime(savedAt)}` : 'Notes save by themselves';
};

/** The first thing that stops the visit from being signed, and the field where it is fixed. */
const findProblem = (notes, medicines, typed) => {
  if (!notes.chiefComplaint.trim()) return { field: 'complaint', message: "Write the patient's complaint." };
  if (typed.diagnosis.trim()) {
    return { field: 'diagnosis', message: `"${typed.diagnosis.trim()}" is not added yet. Choose it from the list, or clear it.` };
  }
  if (notes.diagnoses.length === 0 && !notes.soapNotes.assessment.trim()) {
    return { field: 'diagnosis', message: 'Add a diagnosis.' };
  }
  if (typed.medicine.trim()) {
    return { field: 'medicine', message: `"${typed.medicine.trim()}" is not added yet. Choose it from the list, or clear it.` };
  }
  const unfinished = medicines.find((medicine) => missingFrom(medicine).length > 0);
  return unfinished
    ? { field: 'unfinished', message: `${unfinished.name} still needs: ${missingFrom(unfinished).join(', ')}.` }
    : null;
};

/** Everything prescribed in one visit on one sheet, even when it was issued in two parts. */
const onOneSheet = (prescriptions) => ({
  ...prescriptions[0],
  prescriptionNumber: prescriptions.map((item) => item.prescriptionNumber).join(', '),
  medications: prescriptions.flatMap((item) => item.medications),
  generalInstructions: prescriptions.map((item) => item.generalInstructions).filter(Boolean).join('\n'),
});

export const EncounterEditor = ({ encounter, onReload }) => {
  const navigate = useNavigate();
  const { run, isRunning, isBusy } = useAction();
  const { _id: encounterId, patientId: patient } = encounter;

  const [status, setStatus] = useState(encounter.status);
  const [notes, setNotes] = useState(() => toNotes(encounter));
  const [summary, setSummary] = useState(encounter.aiSummary);
  const [medicines, setMedicines] = useState([]);
  const [advice, setAdvice] = useState('');
  const [typed, setTyped] = useState({ diagnosis: '', medicine: '' }); // in a search box, not chosen yet
  const [dialog, setDialog] = useState(null); // 'finish' | 'leave'
  const [printing, setPrinting] = useState(null); // { prescription, isLast }
  const [hasTriedToFinish, setHasTriedToFinish] = useState(false);
  const { withId, done } = useRequestId();
  const revision = useRef(encounter.revision ?? 0);

  const issued = useApi(['encounter-prescriptions', encounterId], (options) => prescriptionApi.list({ encounterId }, options));
  const orderedLabs = useApi(['encounter-labs', encounterId], (options) => labApi.list({ encounterId }, options));
  const isSigned = status !== 'draft';
  const usual = useApi(isSigned ? null : 'usual-choices', encounterApi.getUsualChoices);
  const history = useApi(isSigned ? null : ['patient-prescriptions', patient._id], (options) =>
    prescriptionApi.list({ patientId: patient._id, limit: 10 }, options)
  );
  const issuedHere = issued.data?.items ?? [];
  const last = history.data?.items.find(
    (item) => item.encounterId?._id !== encounterId && item.status !== 'cancelled'
  );

  const { rxSafety } = useFeatures();
  const medicineNames = useDebounce(medicines.map(({ name }) => name).join('\n'), 200);
  const safetyCheck = useApi(rxSafety && medicineNames ? ['safety', patient._id, medicineNames] : null, (options) =>
    prescriptionApi.checkSafety(patient._id, medicineNames.split('\n'), options)
  );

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
  const hasUnsavedWork = autosave.isDirty || medicines.length > 0;

  useEffect(() => {
    if (!hasUnsavedWork) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedWork]);

  const updateNotes = (changes) => setNotes((previous) => ({ ...previous, ...changes }));
  const updateTyped = (field) => (text) => setTyped((previous) => ({ ...previous, [field]: text }));
  const goHome = () => navigate('/doctor/dashboard');

  const issuePrescription = async () => {
    await prescriptionApi.create(
      withId({
        encounterId,
        patientId: patient._id,
        medications: medicines.map(toMedication),
        generalInstructions: advice,
      })
    );
    done();
    // Cleared straight away so that nothing below can ever issue the same medicines twice.
    setMedicines([]);
    setAdvice('');
    issued.reload();
  };

  const generateSummary = async () => {
    await autosave.flush();
    setSummary(await encounterApi.generateSummary(encounterId));
  };

  const signVisit = async () => {
    await autosave.flush();
    if (medicines.length > 0) await issuePrescription();
    await encounterApi.finalize(encounterId, revision.current);
    setStatus('finalized');
    setDialog(null);
  };

  const finish = async ({ print }) => {
    const isDone = await run(signVisit, {
      key: print ? 'print' : 'sign',
      success: `${fullName(patient)}'s visit is complete.`,
    });
    if (!isDone) return;
    if (!print) {
      goHome();
      return;
    }
    // Already signed: if loading fails, the signed page stays open with its own Print button.
    await run(async () => {
      const { items } = await prescriptionApi.list({ encounterId });
      if (items.length === 0) throw new Error('There is no prescription to print for this visit.');
      setPrinting({ prescription: onOneSheet(items), isLast: true });
    });
  };

  /** Continues from the newer version on the server, keeping what is on this screen. */
  const keepMine = async () => {
    revision.current = (await encounterApi.getByAppointment(encounter.appointmentId)).revision ?? 0;
    autosave.resume();
  };

  const problem = findProblem(notes, medicines, typed);
  const errorIn = (field) => (hasTriedToFinish && problem?.field === field ? problem.message : undefined);

  const askToFinish = () => {
    setHasTriedToFinish(true);
    if (!problem) {
      setDialog('finish');
      return;
    }
    const field = document.querySelector(`[data-visit="${problem.field}"]`);
    field?.scrollIntoView({ block: 'center' });
    field?.focus({ preventScroll: true });
  };

  const vitals = toNumbers(notes.vitals);
  const hasVitals = Object.keys(vitals).length > 0;
  const hasDetails = Object.values(notes.soapNotes).some((text) => text.trim());
  const labCount = orderedLabs.data?.items.length ?? 0;
  const hasSummary = Boolean(summary?.generatedText);

  return (
    <div className="comfortable mx-auto max-w-4xl">
      <PageHeader
        title="Visit"
        description={
          <>
            <span className="data">{encounter.encounterNumber}</span>, {formatDateTime(encounter.encounterDate)}
          </>
        }
        actions={
          <>
            {isSigned && <StatusPill map={ENCOUNTER_STATUS} status={status} />}
            <Button
              variant="outline"
              size="lg"
              icon="arrow_back"
              onClick={() => (hasUnsavedWork ? setDialog('leave') : goHome())}
            >
              Back to today
            </Button>
          </>
        }
      />

      <div className="space-y-4">
        <PatientBanner patient={patient} />
        {isSigned && (
          <Alert tone="success" icon="lock" title="This visit is signed">
            {encounter.finalizedBy?.name && `Signed by ${encounter.finalizedBy.name}, `}
            {encounter.finalizedAt && `${formatDateTime(encounter.finalizedAt)}. `}
            The notes can no longer be edited.
          </Alert>
        )}
        {hasVitals && <VitalsRibbon vitals={vitals} age={ageFrom(patient.dateOfBirth)} />}

        <Card>
          <Input
            label="Complaint"
            className="mb-5"
            data-visit="complaint"
            placeholder="e.g. Fever for 3 days"
            disabled={isSigned}
            maxLength={1000}
            value={notes.chiefComplaint}
            error={errorIn('complaint')}
            onChange={(event) => updateNotes({ chiefComplaint: event.target.value })}
          />
          <DiagnosisPicker
            diagnoses={notes.diagnoses}
            onChange={(diagnoses) => updateNotes({ diagnoses })}
            text={typed.diagnosis}
            onTextChange={updateTyped('diagnosis')}
            usual={usual.data?.diagnoses ?? []}
            disabled={isSigned}
            error={errorIn('diagnosis')}
          />
        </Card>
        <PrescriptionCard
          patient={patient}
          rows={medicines}
          onChange={setMedicines}
          text={typed.medicine}
          onTextChange={updateTyped('medicine')}
          usual={usual.data?.medicines ?? []}
          last={last}
          issued={issuedHere}
          onPrint={(prescriptions) => setPrinting({ prescription: onOneSheet(prescriptions) })}
          safetyCheck={rxSafety ? safetyCheck : null}
          advice={advice}
          onAdviceChange={setAdvice}
          isSigned={isSigned}
          isBusy={isBusy}
          isIssuing={isRunning('prescribe')}
          onIssue={() => run(issuePrescription, { key: 'prescribe', success: 'Prescription issued.' })}
          error={errorIn('medicine')}
          showMissing={hasTriedToFinish}
        />
        <Card title="See the patient again" icon="event_repeat">
          <FollowUpFields
            value={notes.followUpPlan}
            onChange={(followUpPlan) => updateNotes({ followUpPlan })}
            disabled={isSigned}
          />
        </Card>

        <h2 className="pt-3 text-base font-semibold">{isSigned ? 'More' : 'More, only if you need it'}</h2>
        <MoreSection
          icon="monitor_heart"
          title="Vitals"
          status={hasVitals ? 'Recorded' : 'Not recorded'}
        >
          {isSigned ? (
            <p>{hasVitals ? 'Shown at the top of this page.' : 'No vitals were recorded.'}</p>
          ) : (
            <VitalsForm vitals={notes.vitals} onChange={(next) => updateNotes({ vitals: next })} />
          )}
        </MoreSection>
        <MoreSection
          icon="biotech"
          title="Lab tests"
          status={labCount > 0 ? `${labCount} ordered` : 'None ordered'}
          defaultOpen={isSigned && labCount > 0}
        >
          <LabOrders encounterId={encounterId} patientId={patient._id} ordered={orderedLabs} />
        </MoreSection>
        <MoreSection
          icon="clinical_notes"
          title="Detailed notes"
          status={hasDetails ? 'Written' : 'Empty'}
          defaultOpen={isSigned && hasDetails}
        >
          <DetailedNotes soapNotes={notes.soapNotes} onChange={updateNotes} disabled={isSigned} />
        </MoreSection>
        <MoreSection
          icon="auto_awesome"
          title="AI visit summary"
          status={
            !hasSummary ? 'None' : summary.status === 'approved_by_clinician' ? 'Approved' : 'Draft, not approved'
          }
          defaultOpen={isSigned && hasSummary}
        >
          <AiSummary
            summary={summary}
            isSigned={isSigned}
            isBusy={isBusy}
            isRunning={isRunning}
            onGenerate={() => run(generateSummary, { key: 'summary' })}
            onApprove={(text) =>
              run(async () => setSummary(await encounterApi.approveSummary(encounterId, text)), {
                key: 'approve',
                success: 'Summary approved.',
              })
            }
          />
        </MoreSection>
      </div>

      {!isSigned && (
        <div className="sticky bottom-0 z-20 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-surface-container-high bg-surface-container-lowest px-4 py-3 shadow-raised sm:-mx-6 sm:px-6">
          <p role="status" className="mr-auto text-sm text-on-surface-variant">
            {hasTriedToFinish && problem ? (
              <span className="font-semibold text-error">{problem.message}</span>
            ) : (
              <>
                <SaveStatus state={autosave.state} savedAt={autosave.savedAt} />
                {medicines.length > 0 && `. ${plural(medicines.length, 'medicine')} not issued yet`}
              </>
            )}
          </p>
          <Button variant="success" size="lg" icon="check" disabled={isBusy} onClick={askToFinish}>
            Finish visit
          </Button>
        </div>
      )}

      {dialog === 'finish' && (
        <FinishDialog
          patient={patient}
          notes={notes}
          medicines={medicines}
          hasPrescription={medicines.length > 0 || issuedHere.length > 0}
          hasDraftSummary={summary?.status === 'unapproved_draft'}
          safetyCheck={rxSafety ? safetyCheck : null}
          isBusy={isBusy}
          isRunning={isRunning}
          onClose={() => setDialog(null)}
          onFinish={finish}
        />
      )}
      {printing && (
        <PrescriptionPrintModal
          prescription={printing.prescription}
          autoPrint={printing.isLast}
          onClose={() => (printing.isLast ? goHome() : setPrinting(null))}
        />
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
          onConfirm={goHome}
        >
          <p>Your last few seconds of notes, and medicines you have not issued, will be lost.</p>
        </ConfirmDialog>
      )}
    </div>
  );
};
