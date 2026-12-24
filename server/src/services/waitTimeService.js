import { APPOINTMENT_STATUS } from '../constants/domain.js';
import { Appointment } from '../models/Appointment.js';
import { cached } from '../utils/cached.js';
import { dateOnlyRange } from '../utils/clinicTime.js';

const MINUTE_MS = 60 * 1000;
const SAMPLE_SIZE = 60; // recent visits looked at per doctor
const MIN_VISITS = 10; // below this we show a position but no time
const SHORTEST_VISIT = 2; // anything shorter or longer is a forgotten click, not a visit
const LONGEST_VISIT = 180;
const CORRECTION_LIMITS = [0.5, 2];
const STATS_TTL_MS = 5 * MINUTE_MS;
const { ARRIVED, COMPLETED, IN_CONSULTATION } = APPOINTMENT_STATUS;

const minutesBetween = (from, to) => (new Date(to) - new Date(from)) / MINUTE_MS;

const quantile = (sorted, fraction) => {
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  return sorted[lower] + (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower);
};
const sortNumbers = (numbers) => [...numbers].sort((a, b) => a - b);

/** The middle half of a doctor's recent visit lengths, plus a correction learned from past estimates. */
export const summarizeVisits = (visits) => {
  const lengths = sortNumbers(
    visits
      .filter((visit) => visit.consultationStartTime && visit.completedTime)
      .map((visit) => minutesBetween(visit.consultationStartTime, visit.completedTime))
      .filter((minutes) => minutes >= SHORTEST_VISIT && minutes <= LONGEST_VISIT)
  );
  if (lengths.length < MIN_VISITS) return null;

  const ratios = sortNumbers(
    visits
      .filter((visit) => visit.waitEstimate?.raw >= 5 && visit.checkInTime && visit.consultationStartTime)
      .map((visit) => minutesBetween(visit.checkInTime, visit.consultationStartTime) / visit.waitEstimate.raw)
  );
  const [min, max] = CORRECTION_LIMITS;
  const correction = ratios.length < MIN_VISITS ? 1 : Math.min(max, Math.max(min, quantile(ratios, 0.5)));

  return { typical: quantile(lengths, 0.5), spread: quantile(lengths, 0.75) - quantile(lengths, 0.25), correction };
};

/**
 * Estimates the wait for each patient, given the doctor's queue in token order.
 * `busySince` is when the current visit started, or null when the room is free.
 */
export const estimateQueue = (queue, stats, busySince, now = new Date()) => {
  if (!stats) return queue.map((_, index) => ({ position: index + 1 }));
  const remaining = busySince ? Math.max(3, stats.typical - minutesBetween(busySince, now)) : 0;

  return queue.map((_, ahead) => {
    const raw = remaining + ahead * stats.typical;
    const middle = raw * stats.correction;
    // Uncertainty grows with the queue, but more slowly than the wait itself.
    const margin = Math.max(5, (Math.sqrt(ahead + 1) * stats.spread) / 2);
    const toFive = (minutes) => Math.max(0, Math.round(minutes / 5) * 5);
    return {
      position: ahead + 1,
      lowMinutes: toFive(middle - margin),
      highMinutes: Math.max(5, toFive(middle + margin)),
      raw: Math.round(raw),
      shown: Math.round(middle),
    };
  });
};

const recentVisits = (doctorId) =>
  Appointment.find({ doctorId, status: COMPLETED })
    .sort({ appointmentDate: -1 })
    .limit(SAMPLE_SIZE)
    .select('checkInTime consultationStartTime completedTime waitEstimate')
    .lean();

const statsLoaders = new Map();
const getStats = (doctorId) => {
  const id = String(doctorId);
  if (!statsLoaders.has(id)) {
    statsLoaders.set(id, cached(async () => summarizeVisits(await recentVisits(id)), STATS_TTL_MS));
  }
  return statsLoaders.get(id)();
};

/** Map of appointment ID -> estimate, for everyone waiting to see this doctor today. */
export const getDoctorWaits = async (doctorId) => {
  const [stats, today] = await Promise.all([
    getStats(doctorId),
    Appointment.find({
      doctorId,
      appointmentDate: dateOnlyRange(),
      status: { $in: [ARRIVED, IN_CONSULTATION] },
    })
      .select('status queueNumber checkInTime consultationStartTime')
      .sort({ queueNumber: 1, checkInTime: 1 })
      .lean(),
  ]);
  const queue = today.filter((visit) => visit.status === ARRIVED);
  const current = today.find((visit) => visit.status === IN_CONSULTATION);
  const estimates = estimateQueue(queue, stats, current?.consultationStartTime ?? null);
  return new Map(queue.map((visit, index) => [String(visit._id), estimates[index]]));
};

const publicPart = ({ position, lowMinutes, highMinutes }) => ({ position, lowMinutes, highMinutes });

/** Adds `wait` to the waiting visits in a list that may cover several doctors. */
export const withWaits = async (visits) => {
  const waiting = visits.filter((visit) => visit.status === ARRIVED);
  const doctorIds = [...new Set(waiting.map((visit) => String(visit.doctorId._id ?? visit.doctorId)))];
  const waits = new Map((await Promise.all(doctorIds.map(getDoctorWaits))).flatMap((map) => [...map]));
  return visits.map((visit) => {
    const wait = waits.get(String(visit._id));
    return wait ? { ...visit, wait: publicPart(wait) } : visit;
  });
};

/** Keeps the estimate made at check-in, so it can later be compared with what really happened. */
export const rememberEstimate = async (appointment) => {
  const wait = (await getDoctorWaits(appointment.doctorId._id ?? appointment.doctorId)).get(String(appointment._id));
  if (wait?.shown === undefined) return;
  const { raw, shown } = wait;
  await Appointment.updateOne({ _id: appointment._id }, { waitEstimate: { raw, shown } });
};

/** How far off recent estimates were, for administrators. */
export const getWaitAccuracy = cached(async () => {
  const visits = await Appointment.find({
    'waitEstimate.shown': { $exists: true },
    consultationStartTime: { $gt: new Date(0) },
  })
    .sort({ consultationStartTime: -1 })
    .limit(200)
    .select('checkInTime consultationStartTime waitEstimate')
    .lean();
  if (visits.length < MIN_VISITS) return { visits: visits.length };
  const errors = sortNumbers(
    visits.map((visit) =>
      Math.abs(minutesBetween(visit.checkInTime, visit.consultationStartTime) - visit.waitEstimate.shown)
    )
  );
  return { visits: visits.length, typicalErrorMinutes: Math.round(quantile(errors, 0.5)) };
}, STATS_TTL_MS);

/** The signed-in patient's own place in today's queue, or null when they are not waiting. */
export const getMyWait = async (patientId) => {
  const visit = await Appointment.findOne({ patientId, appointmentDate: dateOnlyRange(), status: ARRIVED })
    .select('doctorId queueNumber')
    .populate({ path: 'doctorId', select: 'userId roomNumber', populate: { path: 'userId', select: 'name' } })
    .lean();
  if (!visit) return null;
  const wait = (await getDoctorWaits(visit.doctorId._id)).get(String(visit._id));
  return {
    ...(wait && publicPart(wait)),
    token: visit.queueNumber,
    doctor: visit.doctorId.userId?.name,
    room: visit.doctorId.roomNumber,
  };
};
