import { ENV } from './env.js';

const isOn = (name) => process.env[name]?.trim().toLowerCase() !== 'false';

/** Optional features. Each is on unless its setting in .env is "false". */
export const FEATURES = Object.freeze({
  rxSafety: isOn('FEATURE_RX_SAFETY'),
  missedCare: isOn('FEATURE_MISSED_CARE'),
  waitTimes: isOn('FEATURE_WAIT_TIMES'),
  // Seals are only worth something if they are signed with a key that is not in the database.
  auditSeals: isOn('FEATURE_AUDIT_SEALS') && Boolean(ENV.AUDIT_SEAL_KEY),
});
