import { AI_SUMMARY_STATUS, APPOINTMENT_STATUS, ENCOUNTER_STATUS } from '../constants/domain.js';
import { withDoctor, withName } from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Encounter } from '../models/Encounter.js';
import { generateEncounterSummary } from '../services/aiService.js';
import { recordAudit } from '../services/auditService.js';
import { publishLive } from '../services/liveService.js';
import { nextEncounterNumber } from '../services/sequenceService.js';
import { getUsualChoices } from '../services/usualChoicesService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

const auditEncounter = (req, action, encounter) =>
  recordAudit(req, { action, resourceType: 'Encounter', resourceId: encounter._id });

const findEncounter = async (id) => {
  const encounter = await Encounter.findById(id);
  if (!encounter) throw notFound('Encounter');
  return encounter;
};

const loadByAppointment = (appointmentId) =>
  Encounter.findOne({ appointmentId })
    .populate([{ path: 'patientId' }, withDoctor, withName('finalizedBy')])
    .lean();

/** Opens the chart for an appointment, starting a draft encounter on first use. */
export const getEncounterByAppointment = async (req, res) => {
  const { appointmentId } = req.params;
  let encounter = await loadByAppointment(appointmentId);

  if (!encounter) {
    const appointment = await Appointment.findById(appointmentId).lean();
    if (!appointment) throw notFound('Appointment');
    if ([APPOINTMENT_STATUS.CANCELLED, APPOINTMENT_STATUS.NO_SHOW].includes(appointment.status)) {
      throw new AppError(`This appointment is ${appointment.status}, so there is no visit to open.`, 409);
    }

    try {
      await Encounter.create({
        encounterNumber: await nextEncounterNumber(),
        appointmentId,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        chiefComplaint: appointment.reason || '',
      });
    } catch (error) {
      if (error.code !== 11000) throw error; // opened twice at once: use the first one
    }
    encounter = await loadByAppointment(appointmentId);
  }

  await auditEncounter(req, 'ENCOUNTER_OPEN', encounter);
  return sendSuccess(res, encounter);
};

/** The signed-in doctor's own most-used medicines and diagnoses, to offer as one-tap choices. */
export const listUsualChoices = async (req, res) =>
  sendSuccess(res, await getUsualChoices(req.user.doctorId));

const STALE_MESSAGE = 'These notes were changed somewhere else since you opened them.';
const AUTOSAVE_AUDIT_GAP_MS = 5 * 60 * 1000;

const withoutUndefined = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

/** Matches a revision, treating records from before revisions existed as revision 0. */
const atRevision = (revision) => ({ revision: revision === 0 ? { $in: [0, null] } : revision });

export const saveEncounterDraft = async (req, res) => {
  const { amendmentReason, revision, isAutosave, ...notes } = req.body;
  const encounter = await findEncounter(req.params.id);
  const isAmendment = encounter.status !== ENCOUNTER_STATUS.DRAFT;

  if (isAmendment && !amendmentReason) {
    throw new AppError('This visit is signed. Give a reason to amend it.', 403);
  }
  if (revision !== undefined && revision !== encounter.revision) {
    throw new AppError(STALE_MESSAGE, 409);
  }

  const changes = withoutUndefined(notes);
  // Nested groups are replaced as a whole, so a field the doctor emptied is really removed.
  for (const group of ['vitals', 'followUpPlan']) {
    if (changes[group]) changes[group] = withoutUndefined(changes[group]);
  }
  if (isAmendment) {
    Object.assign(changes, { status: ENCOUNTER_STATUS.AMENDED, amendmentReason });
  }

  const saved = await Encounter.findOneAndUpdate(
    { _id: encounter._id, status: encounter.status, ...atRevision(encounter.revision) },
    { $set: { ...changes, lastEditedBy: req.user.userId }, $inc: { revision: 1 } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!saved) throw new AppError(STALE_MESSAGE, 409);

  // Autosave runs every few seconds while typing; one audit entry per five minutes is enough.
  const isRoutineAutosave =
    isAutosave &&
    encounter.lastEditedBy?.equals(req.user.userId) &&
    Date.now() - encounter.updatedAt.getTime() < AUTOSAVE_AUDIT_GAP_MS;
  if (!isRoutineAutosave) {
    await auditEncounter(req, isAmendment ? 'ENCOUNTER_AMENDED' : 'ENCOUNTER_DRAFT_SAVE', saved);
  }
  return sendSuccess(res, saved, isAmendment ? 'Amendment saved' : 'Draft saved');
};

export const finalizeEncounter = async (req, res) => {
  const { revision } = req.body;
  const encounter = await Encounter.findOneAndUpdate(
    {
      _id: req.params.id,
      status: { $ne: ENCOUNTER_STATUS.FINALIZED },
      ...(revision === undefined ? {} : atRevision(revision)),
    },
    {
      $set: {
        status: ENCOUNTER_STATUS.FINALIZED,
        finalizedAt: new Date(),
        finalizedBy: req.user.userId,
      },
    },
    { returnDocument: 'after' }
  );
  if (!encounter) {
    const current = await findEncounter(req.params.id);
    const isSigned = current.status === ENCOUNTER_STATUS.FINALIZED;
    throw new AppError(isSigned ? 'This visit has already been signed.' : STALE_MESSAGE, 409);
  }

  await Appointment.updateOne(
    { _id: encounter.appointmentId, status: { $ne: APPOINTMENT_STATUS.COMPLETED } },
    { status: APPOINTMENT_STATUS.COMPLETED, completedTime: new Date() }
  );
  publishLive('queue');
  await auditEncounter(req, 'ENCOUNTER_FINALIZED_AND_SIGNED', encounter);
  return sendSuccess(res, encounter, 'Visit signed and completed');
};

export const requestAISummary = async (req, res) => {
  const encounter = await findEncounter(req.params.id);
  if (encounter.status === ENCOUNTER_STATUS.FINALIZED) {
    throw new AppError('This visit is signed, so its summary can no longer be regenerated.', 409);
  }

  encounter.aiSummary = {
    generatedText: await generateEncounterSummary(encounter.toObject()),
    status: AI_SUMMARY_STATUS.DRAFT,
  };
  await encounter.save();

  await auditEncounter(req, 'AI_SUMMARY_GENERATED', encounter);
  return sendSuccess(res, encounter.aiSummary, 'Summary drafted for your review');
};

export const approveAISummary = async (req, res) => {
  const encounter = await findEncounter(req.params.id);
  if (encounter.aiSummary?.status !== AI_SUMMARY_STATUS.DRAFT) {
    throw new AppError('There is no draft summary waiting for approval.', 409);
  }

  encounter.aiSummary = {
    generatedText: req.body.approvedText || encounter.aiSummary.generatedText,
    status: AI_SUMMARY_STATUS.APPROVED,
    approvedAt: new Date(),
    approvedBy: req.user.userId,
  };
  await encounter.save();

  await auditEncounter(req, 'AI_SUMMARY_APPROVED', encounter);
  return sendSuccess(res, encounter.aiSummary, 'Summary approved');
};
