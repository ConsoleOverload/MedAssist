import { ROLES } from '../constants/index.js';
import { PATIENT_CLINICAL, withDoctor, withPatient } from '../constants/projections.js';
import { Encounter } from '../models/Encounter.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { explainPrescription } from '../services/aiService.js';
import { recordAudit } from '../services/auditService.js';
import { notify } from '../services/notificationService.js';
import { nextPrescriptionNumber } from '../services/sequenceService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const details = [
  withPatient(PATIENT_CLINICAL),
  withDoctor,
  { path: 'encounterId', select: 'encounterNumber encounterDate' },
];

/** Limits patients to their own prescriptions as part of the query itself. */
const visibleTo = (user, id) =>
  user.role === ROLES.PATIENT ? { _id: id, patientId: user.patientId ?? null } : { _id: id };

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
    populate: details,
  });
  return sendSuccess(res, items, 'Prescriptions retrieved', 200, meta);
};

export const getPrescriptionById = async (req, res) => {
  const prescription = await Prescription.findOne(visibleTo(req.user, req.params.id)).populate(details).lean();
  if (!prescription) throw notFound('Prescription');
  return sendSuccess(res, prescription);
};

export const createPrescription = async (req, res) => {
  const { encounterId, patientId } = req.body;
  const doctorId = req.body.doctorId || req.user.doctorId;
  if (!doctorId) throw new AppError('Choose the prescribing doctor.', 422);
  if (!(await Encounter.exists({ _id: encounterId, patientId }))) {
    throw new AppError('This visit does not belong to the selected patient.', 422);
  }

  const prescription = await Prescription.create({
    ...req.body,
    doctorId,
    prescriptionNumber: await nextPrescriptionNumber(),
  });
  const { prescriptionNumber } = prescription;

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
    details: { prescriptionNumber },
  });
  return sendSuccess(res, prescription, `Prescription ${prescriptionNumber} issued`, 201);
};

export const generateAIExplanation = async (req, res) => {
  const prescription = await Prescription.findOne(visibleTo(req.user, req.params.id));
  if (!prescription) throw notFound('Prescription');

  prescription.plainLanguageExplanation = {
    text: await explainPrescription(prescription.toObject()),
    generatedAt: new Date(),
  };
  await prescription.save();

  await recordAudit(req, {
    action: 'PRESCRIPTION_EXPLAINED',
    resourceType: 'Prescription',
    resourceId: prescription._id,
  });
  return sendSuccess(res, prescription.plainLanguageExplanation, 'Plain-language guide ready');
};
