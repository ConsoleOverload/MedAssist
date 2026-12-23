import { createApp } from './app.js';
import { closeDB, connectDB } from './config/db.js';
import { ENV } from './config/env.js';
import { startJobs } from './services/jobs.js';
import { closeAllConnections } from './services/liveService.js';
import { backfillSearchKeys } from './services/patientSearchService.js';
import { logger } from './utils/logger.js';

const start = async () => {
  await connectDB();
  const indexed = await backfillSearchKeys();
  if (indexed > 0) logger.info(`Made ${indexed} existing patients searchable`);
  if (!ENV.AUDIT_SEAL_KEY) logger.warn('AUDIT_SEAL_KEY is not set, so the audit trail is not being sealed');
  const stopJobs = startJobs();
  const server = createApp().listen(ENV.PORT, () => {
    logger.info(`MedAssist API listening on http://localhost:${ENV.PORT}/api/v1`);
  });

  const shutdown = (signal) => {
    logger.info(`Received ${signal}, shutting down`);
    stopJobs();
    closeAllConnections();
    server.close(async () => {
      await closeDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

start().catch((error) => {
  const hint =
    error.name === 'MongooseServerSelectionError'
      ? 'Could not reach MongoDB. Check MONGO_URI, or run "npm run db:local" in another terminal.'
      : error.message;
  logger.error(`Startup failed: ${hint}`);
  process.exit(1);
});
