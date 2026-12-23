import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { LOCAL_MONGO_VERSION } from '../constants/localMongo.js';
import { closeDB, connectDB } from '../config/db.js';
import { loadDemoData } from '../seed/demoData.js';

// Runs a throwaway MongoDB on the default port, filled with demo data, for machines without
// MongoDB installed. Everything in it is lost when this process stops.
const PORT = 27017;

console.log('Starting MongoDB. The first run downloads it (about 540 MB)...');
const server = await MongoMemoryServer.create({
  binary: { version: LOCAL_MONGO_VERSION },
  instance: { port: PORT, dbName: 'medassist' },
});

await connectDB(`mongodb://127.0.0.1:${PORT}/medassist`);
await loadDemoData();
await closeDB();
console.log(`Demo database ready at mongodb://127.0.0.1:${PORT}/medassist. Press Ctrl+C to stop.`);

const stop = async () => {
  await server.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
