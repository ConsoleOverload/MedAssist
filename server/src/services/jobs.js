import { FEATURES } from '../config/features.js';
import { logger } from '../utils/logger.js';
import { sealAuditTrail } from './auditSealService.js';
import { runMissedCareChecks } from './missedCareService.js';

const EVERY_MS = 60 * 1000;

const JOBS = [
  { name: 'Missed care checks', isOn: FEATURES.missedCare, run: runMissedCareChecks },
  { name: 'Audit sealing', isOn: FEATURES.auditSeals, run: () => sealAuditTrail() },
];

/** Runs each switched-on job every minute, never overlapping itself. Returns a stop function. */
export const startJobs = () => {
  const timers = JOBS.filter((job) => job.isOn).map(({ name, run }) => {
    let isRunning = false;
    const tick = async () => {
      if (isRunning) return;
      isRunning = true;
      try {
        await run();
      } catch (error) {
        logger.error(`${name} failed; trying again in a minute`, { name: error.name, code: error.code });
      } finally {
        isRunning = false;
      }
    };
    tick();
    return setInterval(tick, EVERY_MS);
  });
  return () => timers.forEach(clearInterval);
};
