import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

// Load test on synthetic data in a throwaway MongoDB. Usage: npm run bench -- <label>
// Results go to bench/results/<label>.json.
process.env.NODE_ENV = 'test';
process.env.AUTH_RATE_LIMIT = '100000';
process.env.API_RATE_LIMIT = '0';
process.env.GEMINI_API_KEY = '';

const PATIENTS = 50000;
const APPOINTMENTS = 100000;
const LAB_ORDERS = 20000;
const REQUESTS = 120;
const CONCURRENCY = 8;

const label = process.argv[2] || 'latest';
const { default: mongoose } = await import('mongoose');
const { LOCAL_MONGO_VERSION } = await import('../src/constants/localMongo.js');
const { connectDB, closeDB } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { loadDemoData } = await import('../src/seed/demoData.js');
const { clinicDay, toDateOnly } = await import('../src/utils/clinicTime.js');
const { Patient } = await import('../src/models/Patient.js');
const { Doctor } = await import('../src/models/Doctor.js');
const { Appointment } = await import('../src/models/Appointment.js');
const { Encounter } = await import('../src/models/Encounter.js');
const { Prescription } = await import('../src/models/Prescription.js');
const { LaboratoryOrder } = await import('../src/models/LaboratoryOrder.js');

const FIRST = ['Maya', 'Liam', 'Noah', 'Emma', 'Ravi', 'Sofia', 'Omar', 'Chloe', 'Yuki', 'Ivan'];
const LAST = Array.from({ length: 400 }, (_, i) => `Family${String(i).padStart(3, '0')}`);
const DAY = 86400000;

const insert = async (model, count, build) => {
  for (let start = 0; start < count; start += 10000) {
    const size = Math.min(10000, count - start);
    await model.collection.insertMany(Array.from({ length: size }, (_, i) => build(start + i)));
  }
};

const fill = async () => {
  await loadDemoData();
  const doctors = await Doctor.find().lean();
  const today = toDateOnly(clinicDay()).getTime();
  const now = new Date();
  const ids = Array.from({ length: PATIENTS }, () => new mongoose.Types.ObjectId());

  await insert(Patient, PATIENTS, (i) => ({
    _id: ids[i],
    mrn: `MRN-${20000 + i}`,
    firstName: FIRST[i % 10],
    lastName: LAST[Math.floor(i / 10) % 400],
    dateOfBirth: new Date(Date.UTC(1950 + (i % 60), i % 12, 1 + (i % 28))),
    gender: i % 2 ? 'female' : 'male',
    phone: `555-${String(1000000 + i)}`,
    email: `person${i}@example.com`,
    allergies: i % 5 ? [] : ['Penicillin'],
    medicalHistory: ['Asthma'],
    address: { street: `${i} Test Street`, city: 'Springfield', state: 'IL', postalCode: '62704' },
    isActive: true,
    createdAt: new Date(now - i * 60000),
    updatedAt: now,
  }));

  const visit = (i, extra) => ({
    appointmentNumber: `BENCH-${i}`,
    patientId: ids[i % PATIENTS],
    doctorId: doctors[i % doctors.length]._id,
    reason: 'Benchmark visit',
    startTime: `${String(8 + (i % 9)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`,
    endTime: '18:00',
    createdAt: now,
    updatedAt: now,
    ...extra,
  });
  await insert(Appointment, APPOINTMENTS - 120, (i) => {
    const day = new Date(today - (1 + (i % 700)) * DAY);
    const started = new Date(day.getTime() + 10 * 3600000);
    return visit(i, {
      status: 'completed',
      appointmentDate: day,
      checkInTime: new Date(started - 1200000),
      consultationStartTime: started,
      completedTime: new Date(started.getTime() + (8 + (i % 20)) * 60000),
    });
  });
  // A busy day: 40 visits for each of the three doctors.
  await insert(Appointment, 120, (n) => {
    const i = APPOINTMENTS + n;
    const status = ['completed', 'arrived', 'booked', 'booked'][Math.floor(n / 3) % 4];
    return visit(i, {
      status,
      appointmentDate: new Date(today),
      startTime: `${String(7 + Math.floor(n / 12)).padStart(2, '0')}:${String(((n * 5) % 60) + 1).padStart(2, '0')}`,
      queueNumber: status === 'booked' ? null : 100 + n,
      checkInTime: status === 'booked' ? null : now,
    });
  });
  await insert(LaboratoryOrder, LAB_ORDERS, (i) => ({
    orderNumber: `BENCHLAB-${i}`,
    accessionNumber: `BENCHACC-${i}`,
    patientId: ids[i % PATIENTS],
    doctorId: doctors[i % doctors.length]._id,
    testName: 'Metabolic panel',
    testCode: 'LAB-CMP',
    status: i % 100 ? 'released' : 'completed_pending_verification',
    verifiedAt: now,
    releasedAt: new Date(now - i * 3600000),
    resultsEnteredAt: now,
    results: Array.from({ length: 6 }, (_, k) => ({ parameter: `P${k}`, value: '5', unit: 'u', flag: 'normal' })),
    createdAt: new Date(now - i * 60000),
    updatedAt: now,
  }));

  // One patient with a long history, for the timeline.
  const chronic = ids[7];
  const visits = await Appointment.find({ appointmentNumber: /^BENCH-/, status: 'completed' }).limit(40).lean();
  await Appointment.collection.updateMany({ _id: { $in: visits.map((v) => v._id) } }, { $set: { patientId: chronic } });
  const text = 'Stable since the last review. Chest clear, no new symptoms reported. '.repeat(4);
  await Encounter.collection.insertMany(
    visits.map((v, i) => ({
      encounterNumber: `BENCHENC-${i}`,
      appointmentId: v._id,
      patientId: chronic,
      doctorId: v.doctorId,
      status: 'finalized',
      encounterDate: v.appointmentDate,
      soapNotes: { subjective: text, objective: text, assessment: text, plan: text },
      diagnoses: [{ code: 'J45.909', description: 'Asthma' }],
      aiSummary: { status: 'approved_by_clinician', generatedText: text },
    }))
  );
  await Prescription.collection.insertMany(
    visits.map((v, i) => ({
      prescriptionNumber: `BENCHRX-${i}`,
      encounterId: v._id,
      patientId: chronic,
      doctorId: v.doctorId,
      medications: Array.from({ length: 3 }, () => ({
        name: 'Metformin', dosage: '500 mg', frequency: 'Twice daily', duration: '30 days', instructions: 'With food',
      })),
      plainLanguageExplanation: { text },
      status: 'active',
      issuedDate: v.appointmentDate,
      createdAt: v.appointmentDate,
    }))
  );

  // Newer versions keep a search index that the bulk inserts above bypass.
  if (Patient.schema.path('searchKeys')) {
    const { backfillSearchKeys } = await import('../src/services/patientSearchService.js');
    await backfillSearchKeys();
  }
  return { chronic };
};

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
const round = (value) => Math.round(value * 10) / 10;

const mongo = await MongoMemoryServer.create({ binary: { version: LOCAL_MONGO_VERSION } });
await connectDB(mongo.getUri('bench'));
console.log('Creating synthetic data...');
const { chronic } = await fill();
const server = createApp().listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const { port } = server.address();
const agent = new http.Agent({ keepAlive: true, maxSockets: 64 });

let queries = 0;
mongoose.set('debug', () => {
  queries += 1;
});

/** Raw HTTP, so that `bytes` is what really crosses the network. */
const send = (method, url, { token, body } = {}) =>
  new Promise((resolve, reject) => {
    const started = performance.now();
    const payload = body && JSON.stringify(body);
    const request = http.request(
      {
        port, agent, method, path: `/api/v1${url}`,
        headers: {
          'accept-encoding': 'gzip, br',
          ...(token && { authorization: `Bearer ${token}` }),
          ...(payload && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) }),
        },
      },
      (response) => {
        const chunks = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          const raw = Buffer.concat(chunks);
          resolve({ status: response.statusCode, ms: performance.now() - started, bytes: raw.length, raw });
        });
      }
    );
    request.on('error', reject);
    request.end(payload);
  });

const signIn = async (email, password) => {
  const { raw } = await send('POST', '/auth/login', { body: { email, password } });
  return JSON.parse(raw).data.accessToken;
};
const tokens = {
  doctor: await signIn('doctor@medassist.local', 'DoctorPass123!'),
  receptionist: await signIn('receptionist@medassist.local', 'ReceptPass123!'),
  admin: await signIn('admin@medassist.local', 'AdminPass123!'),
};

const measure = async (makeRequest, count = REQUESTS) => {
  await makeRequest(0); // warm up
  queries = 0;
  const first = await makeRequest(1);
  if (first.status >= 400) throw new Error(`Unexpected ${first.status}: ${first.raw}`);
  const queriesPerRequest = queries;
  const times = [];
  let next = 2;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < count) {
        const i = next;
        next += 1;
        times.push((await makeRequest(i)).ms);
      }
    })
  );
  times.sort((a, b) => a - b);
  return {
    p50: round(percentile(times, 50)),
    p95: round(percentile(times, 95)),
    p99: round(percentile(times, 99)),
    queries: queriesPerRequest,
    bytes: first.bytes,
  };
};

/** Documents MongoDB had to read to answer one request. */
const documentsRead = async (makeRequest) => {
  const { db } = mongoose.connection;
  await db.command({ profile: 2 });
  await makeRequest();
  await db.command({ profile: 0 });
  const [row] = await db
    .collection('system.profile')
    .aggregate([{ $match: { ns: 'bench.patients' } }, { $group: { _id: null, total: { $sum: '$docsExamined' } } }])
    .toArray();
  await db.collection('system.profile').drop();
  return row?.total ?? 0;
};

const search = (i) => send('GET', `/patients?search=${FIRST[i % 10]}%20${LAST[(i * 7) % 400]}&limit=8`, { token: tokens.receptionist });
const results = { label, node: process.version, data: { PATIENTS, APPOINTMENTS, LAB_ORDERS }, endpoints: {} };
const scenarios = {
  'Doctor dashboard': () => send('GET', '/dashboard/stats', { token: tokens.doctor }),
  'Front-desk dashboard': () => send('GET', '/dashboard/stats', { token: tokens.receptionist }),
  'Admin dashboard': () => send('GET', '/dashboard/stats', { token: tokens.admin }),
  Notifications: () => send('GET', '/notifications', { token: tokens.doctor }),
  'Patient search': search,
  'Patient timeline': () => send('GET', `/patients/${chronic}/timeline`, { token: tokens.doctor }),
};
for (const [name, makeRequest] of Object.entries(scenarios)) results.endpoints[name] = await measure(makeRequest);
results.patientsReadPerSearch = await documentsRead(() => search(3));

// How long everyone else waits while ten people sign in at once.
let stall = 0;
let last = performance.now();
const probe = setInterval(() => {
  const now = performance.now();
  stall = Math.max(stall, now - last - 5);
  last = now;
}, 5);
await new Promise((resolve) => setTimeout(resolve, 100));
stall = 0;
const burst = performance.now();
await Promise.all(Array.from({ length: 10 }, () => signIn('doctor@medassist.local', 'DoctorPass123!')));
results.signInBurst = { totalMs: round(performance.now() - burst), worstStallMs: round(stall) };
clearInterval(probe);

console.table(results.endpoints);
console.log('Patients read per search:', results.patientsReadPerSearch);
console.log('Ten sign-ins at once:', results.signInBurst);

const folder = path.join(import.meta.dirname, 'results');
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(path.join(folder, `${label}.json`), `${JSON.stringify(results, null, 2)}\n`);
server.closeAllConnections();
server.close();
await closeDB();
await mongo.stop();
process.exit(0);
