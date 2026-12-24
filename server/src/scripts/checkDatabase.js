import mongoose from 'mongoose';
import { ENV } from '../config/env.js';
import { ACTIVE_APPOINTMENT_STATUSES } from '../constants/domain.js';
import { Appointment } from '../models/Appointment.js';
import { Patient } from '../models/Patient.js';

// Read-only. Finds existing records that would stop a unique index from building.
// Prints record IDs only, never patient details.
const findDuplicates = (model, key, match = {}) =>
  model.aggregate([
    { $match: match },
    { $group: { _id: key, ids: { $push: '$_id' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

await mongoose.connect(ENV.MONGO_URI, { autoIndex: false, serverSelectionTimeoutMS: 5000 });

const checks = {
  'Double-booked slots (same doctor, day and time)': await findDuplicates(
    Appointment,
    { doctorId: '$doctorId', appointmentDate: '$appointmentDate', startTime: '$startTime' },
    { status: { $in: ACTIVE_APPOINTMENT_STATUSES } }
  ),
  'Duplicate MRNs': await findDuplicates(Patient, '$mrn'),
};
const offMidnight = await Appointment.countDocuments({
  $expr: { $ne: [{ $dateTrunc: { date: '$appointmentDate', unit: 'day' } }, '$appointmentDate'] },
});

for (const [label, groups] of Object.entries(checks)) {
  console.log(`${label}: ${groups.length === 0 ? 'none' : groups.length}`);
  groups.forEach((group) => console.log(`  - records ${group.ids.join(', ')}`));
}
console.log(`Appointments whose date is not stored as midnight UTC: ${offMidnight || 'none'}`);
console.log('Nothing was changed.');

await mongoose.connection.close();
if (offMidnight > 0 || Object.values(checks).some((groups) => groups.length > 0)) process.exitCode = 1;
