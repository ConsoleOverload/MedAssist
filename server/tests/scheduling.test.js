import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { nextWeekday, useTestServer } from './helpers.js';
import { Appointment } from '../src/models/Appointment.js';
import { Doctor } from '../src/models/Doctor.js';
import { DoctorAvailability } from '../src/models/DoctorAvailability.js';
import { Patient } from '../src/models/Patient.js';
import { getAvailableSlots, validateSlotAvailability } from '../src/services/schedulingService.js';

const MONDAY = nextWeekday(1);
const TUESDAY = nextWeekday(2);
const SUNDAY = nextWeekday(0);

describe('Scheduling and the waiting room', () => {
  const api = useTestServer();
  const doctor = () => Doctor.findOne({ licenseNumber: 'MD-884910' });
  const patient = () => Patient.findOne({ mrn: 'MRN-10023' });
  const book = async (as, body) =>
    api.request('POST', '/appointments/book', {
      as,
      body: { doctorId: (await doctor())._id, patientId: (await patient())._id, ...body },
    });

  test('offers working-hour slots and blocks the lunch break', async () => {
    const { slots } = await getAvailableSlots((await doctor())._id, MONDAY);
    const at = (time) => slots.find((slot) => slot.startTime === time);
    assert.equal(at('09:00').isAvailable, true);
    assert.equal(at('13:00').reason, 'Scheduled Break');
    assert.equal(at('16:30').endTime, '17:00');
    assert.equal(at('17:00'), undefined);
  });

  test('refuses times outside hours, in the break, off the grid, on days off and in the past', async () => {
    const { _id } = await doctor();
    await assert.rejects(validateSlotAvailability(_id, MONDAY, '07:00'), /outside the doctor's working hours/);
    await assert.rejects(validateSlotAvailability(_id, MONDAY, '17:00'), /outside the doctor's working hours/);
    await assert.rejects(validateSlotAvailability(_id, MONDAY, '13:30'), /scheduled break/);
    await assert.rejects(validateSlotAvailability(_id, MONDAY, '09:10'), /outside/);
    await assert.rejects(validateSlotAvailability(_id, SUNDAY, '10:00'), /does not work on this day/);
    await assert.rejects(validateSlotAvailability(_id, '2024-01-08', '10:00'), /already passed/);
  });

  test('a day marked unavailable cannot be booked', async () => {
    const other = await Doctor.findOne({ licenseNumber: 'MD-921475' });
    await DoctorAvailability.updateOne({ doctorId: other._id, dayOfWeek: 1 }, { isAvailable: false });
    assert.equal((await getAvailableSlots(other._id, MONDAY)).isAvailable, false);
  });

  test('a conflict is reported clearly, not as a server error', async () => {
    const request = { appointmentDate: MONDAY, startTime: '10:30' };
    assert.equal((await book('receptionist', request)).status, 201);
    const second = await book('receptionist', request);
    assert.equal(second.status, 409);
    assert.match(second.body.message, /already booked/);
  });

  test('of ten simultaneous bookings for one slot, exactly one succeeds', async () => {
    await api.tokenFor('receptionist');
    const results = await Promise.all(
      Array.from({ length: 10 }, () => book('receptionist', { appointmentDate: TUESDAY, startTime: '11:00' }))
    );
    const statuses = results.map((result) => result.status).sort();
    assert.deepEqual(statuses, [201, ...Array(9).fill(409)]);
  });

  test('simultaneous bookings of different slots get unique reference numbers', async () => {
    const times = ['09:00', '09:30', '10:00', '10:30', '14:00', '14:30', '15:00', '15:30'];
    const results = await Promise.all(
      times.map((startTime) => book('receptionist', { appointmentDate: TUESDAY, startTime }))
    );
    assert.ok(results.every((result) => result.status === 201));
    assert.equal(new Set(results.map((r) => r.body.data.appointmentNumber)).size, times.length);
  });

  test('a cancelled slot can be booked again', async () => {
    const request = { appointmentDate: MONDAY, startTime: '15:00' };
    const { body } = await book('receptionist', request);
    await api.request('PATCH', `/appointments/${body.data._id}/status`, {
      as: 'receptionist',
      body: { status: 'cancelled' },
    });
    assert.equal((await book('receptionist', request)).status, 201);
  });

  test('walk-ins are always accepted, even all at once, with consecutive tokens', async () => {
    const before = await Appointment.findOne({ doctorId: (await doctor())._id, queueNumber: { $ne: null } })
      .sort({ appointmentDate: -1, queueNumber: -1 });
    const results = await Promise.all(
      Array.from({ length: 4 }, () => book('receptionist', { appointmentDate: MONDAY, status: 'arrived' }))
    );
    assert.deepEqual(results.map((r) => r.status), [201, 201, 201, 201]);
    const tokens = results.map((r) => r.body.data.queueNumber).sort((a, b) => a - b);
    assert.deepEqual(tokens, [1, 2, 3, 4].map((n) => before.queueNumber + n));
    assert.ok(results.every((r) => /^\d\d:\d\d$/.test(r.body.data.endTime)));
  });

  test('a patient books and cancels their own visit, and nothing more', async () => {
    const booked = await book('patient', { appointmentDate: MONDAY, startTime: '16:00' });
    assert.equal(booked.status, 201);
    const own = await Patient.findOne({ mrn: 'MRN-10021' });
    assert.equal(booked.body.data.patientId, own._id.toString()); // the patientId sent is ignored

    const path = `/appointments/${booked.body.data._id}/status`;
    const change = (as, status) => api.request('PATCH', path, { as, body: { status } });
    assert.equal((await change('otherPatient', 'cancelled')).status, 404);
    assert.equal((await change('patient', 'completed')).status, 403);
    assert.equal((await change('patient', 'cancelled')).status, 200);
    assert.equal((await book('patient', { appointmentDate: MONDAY, status: 'arrived' })).status, 403);
  });

  test('status changes follow the visit order', async () => {
    const { body } = await book('receptionist', { appointmentDate: MONDAY, startTime: '09:30' });
    const change = async (status, as = 'receptionist') =>
      (await api.request('PATCH', `/appointments/${body.data._id}/status`, { as, body: { status } })).status;
    assert.equal(await change('arrived', 'doctor'), 403); // checking in belongs to the front desk
    assert.equal(await change('completed'), 409);
    assert.equal(await change('arrived'), 200);
    assert.equal(await change('in-consultation', 'doctor'), 200);
    assert.equal(await change('in-consultation'), 200); // repeating a step is harmless
    assert.equal(await change('completed'), 200);
    assert.equal(await change('arrived'), 409);
  });
});
