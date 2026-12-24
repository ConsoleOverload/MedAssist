import { FEATURES } from '../config/features.js';
import { ENCOUNTER_STATUS, ROLES } from '../constants/domain.js';
import { PATIENT_CLINICAL, withDoctor, withPatient } from '../constants/projections.js';
import { Encounter } from '../models/Encounter.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { explainPrescription } from '../services/aiService.js';
import { recordAudit } from '../services/auditService.js';
import { createOnce } from '../services/createOnce.js';
import { prescriptionEndsAt } from '../services/currentMedicines.js';
import { notify } from '../services/notificationService.js';
import { requireDoctorId, requireOwnVisit } from '../services/ownVisits.js';
import { checkPrescribing } from '../services/prescribingSafetyService.js';
import { nextPrescriptionNumber } from '../services/sequenceService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const prescriptionDetails = [
  withPatient(PATIENT_CLINICAL),
  withDoctor,
  { path: 'encounterId', select: 'encounterNumber encounterDate status diagnoses followUpPlan' },
];

/** Limits patients to their own prescriptions as part of the query itself. */
const visibleTo = (user, id) =>
  user.role === ROLES.PATIENT ? { _id: id, patientId: user.patientId ?? null } : { _id: id };

/** A visit that is not signed yet, without the parts the doctor may still change. */
const withoutDraftNotes = (encounter) => {
  if (encounter?.status !== ENCOUNTER_STATUS.DRAFT) return encounter;
  const { diagnoses: _diagnoses, followUpPlan: _followUpPlan, ...rest } = encounter;
  return rest;
};

/** Patients do not see the safety check, which is a note between the system and the doctor. */
const forViewer = (user, prescription) => {
  const { safetyCheck, ...rest } = prescription;
  const view = { ...rest, endsAt: prescriptionEndsAt(prescription) };
  return user.role === ROLES.PATIENT
    ? { ...view, encounterId: withoutDraftNotes(view.encounterId) }
    : { ...view, safetyCheck };
};

export const checkPrescription = async (req, res) => {
  if (!FEATURES.rxSafety) throw notFound('Prescribing check');
  return sendSuccess(res, await checkPrescribing(req.body.patientId, req.body.medicines));
};

/** Never stops a prescription: if the check itself fails, that is recorded instead. */
const runSafetyCheck = async (patientId, medications) => {
  if (!FEATURES.rxSafety) return undefined;
  const checkedAt = new Date();
  try {
    const { warnings, notChecked } = await checkPrescribing(
      patientId,
      medications.map(({ name }) => name)
    );
    return { checkedAt, warnings, notChecked };
  } catch (error) {
    logger.error('Prescribing safety check failed', { code: error.code, name: error.name });
    return { checkedAt, failed: true };
  }
};

export const listPrescriptions = async (req, res) => {
  const { page, limit, ...filters } = req.query;
  let filter = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));

  if (req.user.role === ROLES.PATIENT) {
    if (!req.user.patientId) return sendSuccess(res, []);
    filter = { patientId: req.user.patientId };
  }

  const { items, meta } = await paginate(Prescription, filter, {
    page,
    limit,
    sort: { createdAt: -1 },
    populate: prescriptionDetails,
  });
  return sendSuccess(
    res,
    items.map((item) => forViewer(req.user, item)),
    'Prescriptions retrieved',
    200,
    meta
  );
};

export const getPrescriptionById = async (req, res) => {
  const prescription = await Prescription.findOne(visibleTo(req.user, req.params.id)).populate(prescriptionDetails).lean();
  if (!prescription) throw notFound('Prescription');
  return sendSuccess(res, forViewer(req.user, prescription));
};

/** Medicines can be added only by the visit's own doctor, and only until the visit is signed. */
const requireOpenVisit = async (user, encounterId, patientId) => {
  const encounter = await Encounter.findOne({ _id: encounterId, patientId }).select('doctorId status').lean();
  if (!encounter) throw new AppError('This visit does not belong to the selected patient.', 422);
  requireOwnVisit(user, encounter);
  if (encounter.status !== ENCOUNTER_STATUS.DRAFT) {
    throw new AppError('This visit is signed, so medicines can no longer be added to it.', 409);
  }
};

export const createPrescription = async (req, res) => {
  const { requestId, ...details } = req.body;
  const { encounterId, patientId } = details;
  const doctorId = requireDoctorId(req.user);

  const { record: prescription, isRepeat } = await createOnce(
    Prescription,
    { requestId, userId: req.user.userId },
    async (requestKey) => {
      // Checked here, so that a retry after signing still gets the prescription it already made.
      await requireOpenVisit(req.user, encounterId, patientId);
      return Prescription.create({
        ...details,
        doctorId,
        requestKey,
        safetyCheck: await runSafetyCheck(patientId, details.medications),
        prescriptionNumber: await nextPrescriptionNumber(),
      });
    }
  );
  const { prescriptionNumber } = prescription;
  if (isRepeat) return sendSuccess(res, prescription, `Prescription ${prescriptionNumber} issued`);

  const patient = await Patient.findById(patientId).select('userId').lean();
  await notify({
    userId: patient?.userId,
    title: 'New prescription issued',
    message: `Prescription ${prescriptionNumber} is ready. Open it to see how to take your medicines.`,
    type: 'clinical',
    link: '/patient/prescriptions',
  });
  await recordAudit(req, {
    action: 'PRESCRIPTION_CREATE',
    resourceType: 'Prescription',
    resourceId: prescription._id,
    details: {
      prescriptionNumber,
      safetyWarnings: prescription.safetyCheck?.warnings?.map(({ kind, level }) => `${level} ${kind}`),
    },
  });
  return sendSuccess(res, prescription, `Prescription ${prescriptionNumber} issued`, 201);
};

export const generateAIExplanation = async (req, res) => {
  const prescription = await Prescription.findOne(visibleTo(req.user, req.params.id)).lean();
  if (!prescription) throw notFound('Prescription');
  // A prescription never changes once issued, so neither does its guide.
  if (prescription.plainLanguageExplanation?.text) {
    return sendSuccess(res, prescription.plainLanguageExplanation, 'Plain-language guide ready');
  }

  const { plainLanguageExplanation } = await Prescription.findByIdAndUpdate(
    prescription._id,
    {
      $set: {
        'plainLanguageExplanation.text': await explainPrescription(prescription),
        'plainLanguageExplanation.generatedAt': new Date(),
      },
    },
    { returnDocument: 'after' }
  ).lean();

  await recordAudit(req, {
    action: 'PRESCRIPTION_EXPLAINED',
    resourceType: 'Prescription',
    resourceId: prescription._id,
  });
  return sendSuccess(res, plainLanguageExplanation, 'Plain-language guide ready');
};
