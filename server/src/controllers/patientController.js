import { AI_SUMMARY_STATUS, ROLES, SIGNED_ENCOUNTER_STATUSES } from '../constants/domain.js';
import {
  HIDDEN_FROM_RECEPTION,
  patientFieldsFor,
  withoutClinicalFields,
} from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { Encounter } from '../models/Encounter.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { recordAudit } from '../services/auditService.js';
import { getCareSummary } from '../services/careSummaryService.js';
import { createOnce } from '../services/createOnce.js';
import { releasedToPatient } from '../services/labService.js';
import { buildSearchKeys, patientSearchFilter, samePhoneFilter } from '../services/patientSearchService.js';
import { nextMrn } from '../services/sequenceService.js';
import { issueSignUpCode } from '../services/signUpCodeService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const withFullName = (patient) => ({ ...patient, fullName: `${patient.firstName} ${patient.lastName}` });

const isReception = (req) => req.user.role === ROLES.RECEPTIONIST;

export const listPatients = async (req, res) => {
  const { search, page, limit } = req.query;
  const filter = { isActive: true };

  if (search) Object.assign(filter, patientSearchFilter(search));

  const { items, meta } = await paginate(Patient, filter, {
    page,
    limit,
    sort: { createdAt: -1 },
    select: patientFieldsFor(req.user.role),
  });
  return sendSuccess(res, items.map(withFullName), 'Patients retrieved', 200, meta);
};

export const getPatientById = async (req, res) => {
  const patient = await Patient.findById(req.params.id)
    .select(isReception(req) ? HIDDEN_FROM_RECEPTION : '')
    .populate('userId', 'email name role avatar')
    .lean();
  if (!patient) throw notFound('Patient');

  await recordAudit(req, {
    action: 'PATIENT_RECORD_VIEW',
    resourceType: 'Patient',
    resourceId: patient._id,
  });
  return sendSuccess(res, withFullName(patient));
};

export const createPatient = async (req, res) => {
  const { requestId, ...details } = req.body;
  const register = async (requestKey) => {
    const existing = await Patient.findOne({
      ...samePhoneFilter(details.phone),
      isActive: true,
      // The same form sent twice at once is a repeat, which createOnce recognizes, not a clash.
      ...(requestKey && { requestKey: { $ne: requestKey } }),
    })
      .select('mrn firstName lastName')
      .lean();
    if (existing) {
      throw new AppError(
        `This phone number is already registered to ${existing.firstName} ${existing.lastName} (${existing.mrn}).`,
        409
      );
    }
    return Patient.create({ ...details, requestKey, mrn: await nextMrn() });
  };

  const { record: patient, isRepeat } = await createOnce(Patient, { requestId, userId: req.user.userId }, register);
  if (!isRepeat) {
    await recordAudit(req, {
      action: 'PATIENT_CREATE',
      resourceType: 'Patient',
      resourceId: patient._id,
      details: { mrn: patient.mrn },
    });
  }
  const { requestKey: _requestKey, searchKeys: _searchKeys, ...created } = patient.toObject();
  return sendSuccess(
    res,
    isReception(req) ? withoutClinicalFields(created) : created,
    'Patient registered successfully',
    201
  );
};

/** A one-time code for a patient who was registered at the front desk and wants online access. */
export const createSignUpCode = async (req, res) => {
  const { id } = req.params;
  if (!(await Patient.exists({ _id: id, isActive: true }))) throw notFound('Patient');
  const issued = await issueSignUpCode(id);
  if (!issued) throw new AppError('This patient already has an online account.', 409);

  await recordAudit(req, { action: 'PATIENT_SIGN_UP_CODE', resourceType: 'Patient', resourceId: id });
  return sendSuccess(res, issued, 'Sign-up code created', 201);
};

export const updatePatient = async (req, res) => {
  // Reception cannot see allergies or conditions, so it must not be able to overwrite them either.
  const changes = isReception(req) ? withoutClinicalFields(req.body) : req.body;
  const patient = await Patient.findByIdAndUpdate(req.params.id, changes, {
    returnDocument: 'after',
    runValidators: true,
  }).select(isReception(req) ? HIDDEN_FROM_RECEPTION : '');
  if (!patient) throw notFound('Patient');
  await Patient.updateOne({ _id: patient._id }, { searchKeys: buildSearchKeys(patient) });

  await recordAudit(req, {
    action: 'PATIENT_UPDATE',
    resourceType: 'Patient',
    resourceId: patient._id,
    details: { fields: Object.keys(changes) },
  });
  return sendSuccess(res, patient, 'Patient details updated');
};

/** Facts a clinician needs before a consultation, compiled from the patient's own chart. */
export const getPatientCareSummary = async (req, res) => {
  const summary = await getCareSummary(req.params.id);
  if (!summary) throw notFound('Patient');

  await recordAudit(req, {
    action: 'PATIENT_CARE_SUMMARY_VIEW',
    resourceType: 'Patient',
    resourceId: req.params.id,
  });
  return sendSuccess(res, summary);
};

/** Newest-first history. `limit` applies to each kind of record; `meta.hasMore` flags older ones. */
export const getPatientTimeline = async (req, res) => {
  const patientId = req.params.id;
  const isPatient = req.user.role === ROLES.PATIENT;
  const { page, limit } = req.query;

  let hasMore = false;
  const load = async (model, filter, sort, fields) => {
    const rows = await model
      .find({ patientId, ...filter })
      .select(`doctorId status ${fields}`)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit + 1) // one extra, only to know whether there are more
      .lean();
    if (rows.length > limit) hasMore = true;
    return rows.slice(0, limit);
  };

  const [appointments, encounters, prescriptions, labOrders] = await Promise.all([
    load(Appointment, {}, { appointmentDate: -1 }, 'appointmentDate startTime endTime reason'),
    // Patients never see unsigned notes.
    load(
      Encounter,
      isPatient ? { status: { $in: SIGNED_ENCOUNTER_STATUSES } } : {},
      { encounterDate: -1 },
      'encounterDate chiefComplaint diagnoses soapNotes aiSummary'
    ),
    load(
      Prescription,
      {},
      { issuedDate: -1 },
      'issuedDate prescriptionNumber medications plainLanguageExplanation.text'
    ),
    load(
      LaboratoryOrder,
      isPatient ? releasedToPatient(patientId) : {},
      { createdAt: -1 },
      'createdAt testName results'
    ),
  ]);

  // The same few doctors appear many times, so each is looked up once.
  const all = [...appointments, ...encounters, ...prescriptions, ...labOrders];
  const doctors = await Doctor.find({ _id: { $in: [...new Set(all.map((r) => String(r.doctorId)))] } })
    .select('userId departmentId')
    .populate([
      { path: 'userId', select: 'name' },
      { path: 'departmentId', select: 'name' },
    ])
    .lean();
  const doctorById = new Map(doctors.map((doctor) => [String(doctor._id), doctor]));
  const doctorName = (record) => doctorById.get(String(record.doctorId))?.userId?.name || 'Doctor';

  const events = [
    ...appointments.map((record) => ({
      id: record._id,
      eventType: 'appointment',
      date: record.appointmentDate,
      title: `Appointment: ${record.reason}`,
      doctor: doctorName(record),
      department: doctorById.get(String(record.doctorId))?.departmentId?.name || 'General',
      status: record.status,
      time: `${record.startTime} - ${record.endTime}`,
    })),
    ...encounters.map((record) => ({
      id: record._id,
      eventType: 'encounter',
      date: record.encounterDate,
      title: `Visit: ${record.chiefComplaint || 'Consultation'}`,
      doctor: doctorName(record),
      status: record.status,
      diagnoses: record.diagnoses,
      soapNotes: record.soapNotes,
      aiSummary:
        isPatient && record.aiSummary?.status !== AI_SUMMARY_STATUS.APPROVED ? undefined : record.aiSummary,
    })),
    ...prescriptions.map((record) => ({
      id: record._id,
      eventType: 'prescription',
      date: record.issuedDate,
      title: `Prescription ${record.prescriptionNumber}`,
      doctor: doctorName(record),
      status: record.status,
      medications: record.medications,
      plainLanguageExplanation: record.plainLanguageExplanation?.text,
    })),
    ...labOrders.map((record) => ({
      id: record._id,
      eventType: 'laboratory',
      date: record.createdAt,
      title: `Lab test: ${record.testName}`,
      doctor: doctorName(record),
      status: record.status,
      results: record.results,
    })),
  ].sort((a, b) => b.date - a.date);

  await recordAudit(req, {
    action: 'PATIENT_TIMELINE_VIEW',
    resourceType: 'Patient',
    resourceId: patientId,
  });

  return sendSuccess(res, events, 'Timeline retrieved', 200, { page, limit, hasMore });
};
