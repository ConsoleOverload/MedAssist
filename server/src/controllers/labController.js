import { LAB_STATUS, ROLES } from '../constants/domain.js';
import { withDoctor, withName, withPatient } from '../constants/projections.js';
import { Doctor } from '../models/Doctor.js';
import { Encounter } from '../models/Encounter.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Patient } from '../models/Patient.js';
import { recordAudit } from '../services/auditService.js';
import { createOnce } from '../services/createOnce.js';
import { advanceLabOrder, releasedToPatient } from '../services/labService.js';
import { publishLive } from '../services/liveService.js';
import { notify } from '../services/notificationService.js';
import { requireDoctorId } from '../services/ownVisits.js';
import { nextAccessionNumber, nextLabOrderNumber } from '../services/sequenceService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const orderDetails = [
  withPatient(),
  withDoctor,
  withName('sampleCollectedBy'),
  withName('resultsEnteredBy'),
  withName('verifiedBy'),
  withName('releasedBy'),
];

const auditOrder = (req, action, order, details) =>
  recordAudit(req, { action, resourceType: 'LaboratoryOrder', resourceId: order._id, details });

export const listLabOrders = async (req, res) => {
  const { page, limit, ...filters } = req.query;
  let filter = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));

  if (req.user.role === ROLES.PATIENT) {
    if (!req.user.patientId) return sendSuccess(res, []);
    filter = releasedToPatient(req.user.patientId);
  }

  const { items, meta } = await paginate(LaboratoryOrder, filter, {
    page,
    limit,
    sort: { createdAt: -1 },
    populate: orderDetails,
  });
  return sendSuccess(res, items, 'Lab orders retrieved', 200, meta);
};

export const getLabOrderById = async (req, res) => {
  const { id } = req.params;
  const filter =
    req.user.role === ROLES.PATIENT ? { _id: id, ...releasedToPatient(req.user.patientId) } : { _id: id };

  const order = await LaboratoryOrder.findOne(filter).populate(orderDetails).lean();
  if (!order) throw notFound('Lab report');

  await auditOrder(req, 'LAB_REPORT_VIEW', order);
  return sendSuccess(res, order);
};

export const createLabOrder = async (req, res) => {
  const { requestId, ...details } = req.body;
  const { patientId, encounterId } = details;
  const doctorId = requireDoctorId(req.user);
  const [patient, visit] = await Promise.all([
    Patient.exists({ _id: patientId }),
    encounterId && Encounter.exists({ _id: encounterId, patientId, doctorId }),
  ]);
  if (!patient) throw notFound('Patient');
  if (encounterId && !visit) throw new AppError('This is not your visit with the selected patient.', 422);

  const { record: order, isRepeat } = await createOnce(
    LaboratoryOrder,
    { requestId, userId: req.user.userId },
    async (requestKey) =>
      LaboratoryOrder.create({
        ...details,
        doctorId,
        requestKey,
        orderNumber: await nextLabOrderNumber(),
        status: LAB_STATUS.ORDERED,
      })
  );
  if (isRepeat) return sendSuccess(res, order, 'Lab test ordered');
  publishLive('lab');

  await auditOrder(req, 'LAB_ORDER_CREATE', order, {
    orderNumber: order.orderNumber,
    testCode: order.testCode,
  });
  return sendSuccess(res, order, 'Lab test ordered', 201);
};

export const collectSample = async (req, res) => {
  const accessionNumber = (req.body.accessionNumber || (await nextAccessionNumber())).toUpperCase();
  const order = await advanceLabOrder(req.params.id, {
    from: [LAB_STATUS.ORDERED],
    to: LAB_STATUS.SAMPLE_COLLECTED,
    changes: { accessionNumber, sampleCollectedAt: new Date(), sampleCollectedBy: req.user.userId },
  });
  await auditOrder(req, 'LAB_SAMPLE_COLLECTED', order, { accessionNumber });
  return sendSuccess(res, order, `Sample collected. Accession number: ${accessionNumber}`);
};

export const startProcessing = async (req, res) => {
  const order = await advanceLabOrder(req.params.id, {
    from: [LAB_STATUS.SAMPLE_COLLECTED],
    to: LAB_STATUS.IN_PROCESSING,
    changes: { processingStartedAt: new Date() },
  });
  await auditOrder(req, 'LAB_PROCESSING_STARTED', order);
  return sendSuccess(res, order, 'Sample is now in processing');
};

export const enterResults = async (req, res) => {
  const { results, technicianNotes } = req.body;
  const order = await advanceLabOrder(req.params.id, {
    // Results may be corrected until someone verifies them, and never afterwards.
    from: [LAB_STATUS.IN_PROCESSING, LAB_STATUS.PENDING_VERIFICATION],
    to: LAB_STATUS.PENDING_VERIFICATION,
    changes: {
      results,
      ...(technicianNotes !== undefined ? { technicianNotes } : {}),
      resultsEnteredAt: new Date(),
      resultsEnteredBy: req.user.userId,
    },
  });

  const doctor = await Doctor.findById(order.doctorId).select('userId').lean();
  const isCritical = results.some((result) => result.flag === 'critical');
  await notify({
    userId: doctor?.userId,
    title: isCritical ? 'Critical lab result to sign' : 'Lab result to sign',
    message: `${order.testName} (${order.orderNumber}) is ready for you to review.`,
    type: 'lab',
    link: '/doctor/results',
  });
  await auditOrder(req, 'LAB_RESULTS_ENTERED', order, { parametersCount: results.length });
  return sendSuccess(res, order, 'Results sent to the doctor to sign');
};

export const verifyResults = async (req, res) => {
  const { id } = req.params;
  // Doctors do not enter results, but an account's role can change between the two steps.
  const enteredByMe = { _id: id, resultsEnteredBy: req.user.userId, status: LAB_STATUS.PENDING_VERIFICATION };
  if (await LaboratoryOrder.exists(enteredByMe)) {
    throw new AppError('Results must be verified by someone other than the person who entered them.', 403);
  }

  const order = await advanceLabOrder(id, {
    from: [LAB_STATUS.PENDING_VERIFICATION],
    to: LAB_STATUS.VERIFIED,
    changes: { verifiedAt: new Date(), verifiedBy: req.user.userId },
    where: { resultsEnteredBy: { $ne: req.user.userId } },
  });
  await auditOrder(req, 'LAB_RESULTS_VERIFIED', order);
  return sendSuccess(res, order, 'Results verified');
};

export const releaseResults = async (req, res) => {
  const order = await advanceLabOrder(req.params.id, {
    from: [LAB_STATUS.VERIFIED],
    to: LAB_STATUS.RELEASED,
    changes: { releasedAt: new Date(), releasedBy: req.user.userId },
    where: { verifiedAt: { $ne: null }, verifiedBy: { $ne: null } },
  });

  const patient = await Patient.findById(order.patientId).select('userId').lean();
  await notify({
    userId: patient?.userId,
    title: 'Lab report available',
    message: `Your report for ${order.testName} is ready to view.`,
    type: 'lab',
    link: '/patient/lab-reports',
  });
  await auditOrder(req, 'LAB_RESULTS_RELEASED_TO_PATIENT', order);
  return sendSuccess(res, order, 'Results released to the patient');
};
