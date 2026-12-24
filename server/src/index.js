import { createApp } from './app.js';
import { closeDB, connectDB } from './config/db.js';
import { ENV } from './config/env.js';
import { startJobs } from './services/jobs.js';
import { closeAllConnections } from './services/liveService.js';
import { backfillSearchKeys } from './services/patientSearchService.js';
import { logger } from './utils/logger.js';

const FORCE_EXIT_MS = 10 * 1000;

/** Finishes requests in progress, then closes. A second signal, or taking too long, ends it at once. */
const shutdownOf = ({ server, stopJobs }) => {
  let isClosing = false;
  return (reason, exitCode = 0) => {
    if (isClosing) process.exit(exitCode);
    isClosing = true;
    logger.info(`Shutting down: ${reason}`);
    setTimeout(() => process.exit(exitCode), FORCE_EXIT_MS).unref();
    stopJobs();
    closeAllConnections();
    server.close(async () => {
      await closeDB().catch(() => {});
      process.exit(exitCode);
    });
  };
};

const listen = (app) =>
  new Promise((resolve, reject) => {
    const server = app.listen(ENV.PORT, () => resolve(server)).once('error', reject);
  });

const start = async () => {
  await connectDB();
  const indexed = await backfillSearchKeys();
  if (indexed > 0) logger.info(`Made ${indexed} existing patients searchable`);
  if (!ENV.AUDIT_SEAL_KEY) logger.warn('AUDIT_SEAL_KEY is not set, so the audit trail is not being sealed');

  const server = await listen(createApp());
  logger.info(`MedAssist API listening on http://localhost:${ENV.PORT}/api/v1`);
  const shutdown = shutdownOf({ server, stopJobs: startJobs() });

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  // After either of these the process can no longer be trusted; the host starts a fresh one. The
  // message is left out of the log because it can quote patient data.
  for (const event of ['unhandledRejection', 'uncaughtException']) {
    process.on(event, (error) => {
      logger.error(event, { name: error?.name, code: error?.code, stack: String(error?.stack).split('\n').slice(1) });
      shutdown(event, 1);
    });
  }
};

const HINTS = {
  MongooseServerSelectionError: 'Could not reach MongoDB. Check MONGO_URI, or run "npm run db:local" in another terminal.',
  EADDRINUSE: `Port ${ENV.PORT} is already in use. Is MedAssist running in another window?`,
};

start().catch((error) => {
  logger.error(`Startup failed: ${HINTS[error.code] ?? HINTS[error.name] ?? error.message}`);
  process.exit(1);
});
