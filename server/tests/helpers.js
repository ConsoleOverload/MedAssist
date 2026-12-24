import { after, before } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.CLINIC_TIMEZONE = 'UTC';
process.env.AUTH_RATE_LIMIT ??= '1000';
process.env.API_RATE_LIMIT ??= '0';
// Always set, so that a real key in .env is never used by a test.
process.env.GEMINI_API_KEY = process.env.TEST_GEMINI_API_KEY ?? '';
process.env.AUDIT_SEAL_KEY ??= 'test-only-seal-key';

const { MongoMemoryServer } = await import('mongodb-memory-server-core');
const { LOCAL_MONGO_VERSION } = await import('../src/constants/localMongo.js');
const { closeDB, connectDB } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { loadDemoData } = await import('../src/seed/demoData.js');

export const ACCOUNTS = {
  admin: ['admin@medassist.local', 'AdminPass123!'],
  doctor: ['doctor@medassist.local', 'DoctorPass123!'],
  otherDoctor: ['dr.lin@medassist.local', 'DoctorPass123!'],
  receptionist: ['receptionist@medassist.local', 'ReceptPass123!'],
  labTech: ['labtech@medassist.local', 'LabPass123!'],
  patient: ['patient@medassist.local', 'PatientPass123!'],
  otherPatient: ['patient2@medassist.local', 'PatientPass123!'],
};

/**
 * Starts a private MongoDB with demo data and a real HTTP server for one test file.
 * Tests never touch the database configured in .env.
 */
export const useTestServer = () => {
  const context = { tokens: {} };
  let mongo;
  let server;

  /** Calls the API as one of ACCOUNTS (or anonymously when `as` is omitted). */
  context.request = async (method, path, { as, body, headers = {} } = {}) => {
    const response = await fetch(`${context.origin}/api/v1${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(as ? { Authorization: `Bearer ${await context.tokenFor(as)}` } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  };

  context.tokenFor = async (account) => {
    if (!context.tokens[account]) {
      const [email, password] = ACCOUNTS[account];
      const { body } = await context.request('POST', '/auth/login', { body: { email, password } });
      context.tokens[account] = body.data.accessToken;
    }
    return context.tokens[account];
  };

  before(async () => {
    mongo = await MongoMemoryServer.create({ binary: { version: LOCAL_MONGO_VERSION } });
    await connectDB(mongo.getUri('medassist_test'));
    await loadDemoData();
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    context.origin = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    server?.closeAllConnections();
    server?.close();
    await closeDB();
    await mongo?.stop();
  });

  return context;
};

/** The next date (YYYY-MM-DD) that falls on a weekday number, always in the future. */
export const nextWeekday = (weekday) => {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  while (date.getUTCDay() !== weekday) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};
