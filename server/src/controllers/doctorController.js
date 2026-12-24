import { ROLES } from '../constants/domain.js';
import { Doctor } from '../models/Doctor.js';
import { DoctorAvailability } from '../models/DoctorAvailability.js';
import { recordAudit } from '../services/auditService.js';
import { getAvailableSlots } from '../services/schedulingService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

/** Doctors' contact details are for colleagues only. */
const doctorDetails = (role) => [
  { path: 'userId', select: role === ROLES.PATIENT ? 'name avatar' : 'name email phone avatar' },
  { path: 'departmentId', select: 'name code color description' },
];

export const listDoctors = async (req, res) => {
  const { departmentId, search } = req.query;
  const filter = { isActive: true };
  if (departmentId) filter.departmentId = departmentId;

  let doctors = await Doctor.find(filter)
    .populate(doctorDetails(req.user.role))
    .sort({ createdAt: 1 })
    .lean();
  if (search) {
    // The clinic's doctor list is small, and the name lives on the linked user account.
    const term = search.toLowerCase();
    doctors = doctors.filter((doctor) =>
      [doctor.userId?.name, doctor.departmentId?.name, ...(doctor.specialties || [])].some((value) =>
        value?.toLowerCase().includes(term)
      )
    );
  }
  return sendSuccess(res, doctors);
};

export const getDoctorById = async (req, res) => {
  const [doctor, schedules] = await Promise.all([
    Doctor.findById(req.params.id).populate(doctorDetails(req.user.role)).lean(),
    DoctorAvailability.find({ doctorId: req.params.id }).sort({ dayOfWeek: 1 }).lean(),
  ]);
  if (!doctor) throw notFound('Doctor');
  return sendSuccess(res, { ...doctor, schedules });
};

export const updateAvailability = async (req, res) => {
  const { id } = req.params;
  if (req.user.role === ROLES.DOCTOR && req.user.doctorId !== id) {
    throw new AppError('You can only change your own schedule.', 403);
  }
  if (!(await Doctor.exists({ _id: id }))) throw notFound('Doctor');

  await DoctorAvailability.bulkWrite(
    req.body.schedules.map((schedule) => ({
      updateOne: {
        filter: { doctorId: id, dayOfWeek: schedule.dayOfWeek },
        update: { $set: schedule },
        upsert: true,
      },
    }))
  );
  await recordAudit(req, {
    action: 'DOCTOR_SCHEDULE_UPDATE',
    resourceType: 'Doctor',
    resourceId: id,
    details: { days: req.body.schedules.map((schedule) => schedule.dayOfWeek) },
  });

  const schedules = await DoctorAvailability.find({ doctorId: id }).sort({ dayOfWeek: 1 }).lean();
  return sendSuccess(res, schedules, 'Schedule updated');
};

export const getDoctorSlots = async (req, res) =>
  sendSuccess(res, await getAvailableSlots(req.params.id, req.query.date));
