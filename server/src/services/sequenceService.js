import { Appointment } from '../models/Appointment.js';
import { Counter } from '../models/Counter.js';
import { Encounter } from '../models/Encounter.js';
import { Invoice } from '../models/Invoice.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { clinicDay, dateOnlyRange } from '../utils/clinicTime.js';

/**
 * Atomically returns the next number in a series. The first time a series is used,
 * `getCurrentMax` supplies the highest number already in the database, so existing records
 * are continued rather than collided with.
 */
const nextInSeries = async (key, getCurrentMax = async () => 0) => {
  const increment = () =>
    Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { returnDocument: 'after' }).lean();

  const existing = await increment();
  if (existing) return existing.seq;

  const seq = await getCurrentMax();
  try {
    await Counter.create({ _id: key, seq });
  } catch (error) {
    if (error.code !== 11000) throw error; // another request created the series first
  }
  return (await increment()).seq;
};

/** Finds the highest existing number inside MongoDB instead of loading every record. */
const highestSuffix = (model, field, prefix) => async () => {
  const [row] = await model.aggregate([
    { $match: { [field]: { $regex: `^${prefix}\\d+$` } } },
    {
      $group: {
        _id: null,
        max: { $max: { $toInt: { $substrBytes: [`$${field}`, prefix.length, -1] } } },
      },
    },
  ]);
  return row?.max ?? 0;
};

const dailyNumber = async (model, field, code, day = clinicDay()) => {
  const prefix = `${code}-${day.replaceAll('-', '')}-`;
  const seq = await nextInSeries(prefix, highestSuffix(model, field, prefix));
  return `${prefix}${String(seq).padStart(3, '0')}`;
};

export const nextAppointmentNumber = (day) => dailyNumber(Appointment, 'appointmentNumber', 'APT', day);
export const nextEncounterNumber = () => dailyNumber(Encounter, 'encounterNumber', 'ENC');
export const nextPrescriptionNumber = () => dailyNumber(Prescription, 'prescriptionNumber', 'RX');
export const nextLabOrderNumber = () => dailyNumber(LaboratoryOrder, 'orderNumber', 'LAB');
export const nextInvoiceNumber = () => dailyNumber(Invoice, 'invoiceNumber', 'INV');

export const nextReceiptNumber = async () => {
  const prefix = `RCP-${clinicDay().replaceAll('-', '')}-`;
  return `${prefix}${String(await nextInSeries(prefix)).padStart(4, '0')}`;
};

export const nextAccessionNumber = async () => {
  const seq = await nextInSeries('ACC-', highestSuffix(LaboratoryOrder, 'accessionNumber', 'ACC-'));
  return `ACC-${String(seq).padStart(5, '0')}`;
};

export const nextMrn = async () => {
  const seq = await nextInSeries('MRN-', async () =>
    Math.max(1000, await highestSuffix(Patient, 'mrn', 'MRN-')())
  );
  return `MRN-${String(seq).padStart(5, '0')}`;
};

/** The next waiting-room token for a doctor on a given day. */
export const nextQueueToken = (doctorId, appointmentDate) => {
  const day = appointmentDate.toISOString().slice(0, 10);
  return nextInSeries(`QUEUE-${doctorId}-${day}`, async () => {
    const last = await Appointment.findOne({
      doctorId,
      appointmentDate: dateOnlyRange(day),
      queueNumber: { $ne: null },
    })
      .sort({ queueNumber: -1 })
      .select('queueNumber')
      .lean();
    return last?.queueNumber ?? 0;
  });
};
