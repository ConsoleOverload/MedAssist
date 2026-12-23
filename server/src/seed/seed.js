import mongoose from 'mongoose';
import { closeDB, connectDB } from '../config/db.js';
import { ENV } from '../config/env.js';
import { loadDemoData } from './demoData.js';

// Seeding wipes the database first, so it must never run against real records.
if (ENV.isProduction) {
  console.error('Refusing to seed: this would erase all production data.');
  process.exit(1);
}

try {
  await connectDB();
  const { host, name } = mongoose.connection;
  console.log(`Replacing all data in ${host}/${name} with demo records...`);
  await loadDemoData();
  console.log('Done. The demo sign-ins are listed in README.md.');
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await closeDB();
}
