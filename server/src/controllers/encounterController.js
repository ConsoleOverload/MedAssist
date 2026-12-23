import { AI_SUMMARY_STATUS, APPOINTMENT_STATUS, ENCOUNTER_STATUS } from '../constants/index.js';
import { withDoctor, withName } from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Encounter } from '../models/Encounter.js';
import { generateEncounterSummary } from '../services/aiService.js';
import { recordAudit } from '../services/auditService.js';
import { nextEncounterNumber } from '../services/sequenceService.js';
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

export const saveEncounterDraft = async (req, res) => {
  const { amendmentReason, ...changes } = req.body;
  const encounter = await findEncounter(req.params.id);

  if (encounter.status !== ENCOUNTER_STATUS.DRAFT) {
    if (!amendmentReason) {
      throw new AppError('This visit is signed. Give a reason to amend it.', 403);
    }
    encounter.status = ENCOUNTER_STATUS.AMENDED;
    encounter.amendmentReason = amendmentReason;
  }

  encounter.set(changes);
  await encounter.save();

  const isAmendment = encounter.status === ENCOUNTER_STATUS.AMENDED;
  await auditEncounter(req, isAmendment ? 'ENCOUNTER_AMENDED' : 'ENCOUNTER_DRAFT_SAVE', encounter);
  return sendSuccess(res, encounter, isAmendment ? 'Amendment saved' : 'Draft saved');
};

export const finalizeEncounter = async (req, res) => {
  const encounter = await Encounter.findOneAndUpdate(
    { _id: req.params.id, status: { $ne: ENCOUNTER_STATUS.FINALIZED } },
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
    await findEncounter(req.params.id);
    throw new AppError('This visit has already been signed.', 409);
  }

  await Appointment.updateOne(
    { _id: encounter.appointmentId, status: { $ne: APPOINTMENT_STATUS.COMPLETED } },
    { status: APPOINTMENT_STATUS.COMPLETED, completedTime: new Date() }
  );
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
