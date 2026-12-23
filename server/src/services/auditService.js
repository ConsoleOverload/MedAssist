import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

/**
 * Appends an entry to the audit trail.
 *
 * `details` must hold identifiers and codes only, never names or clinical content. A failed
 * write is logged as an error rather than thrown, so patient care is not blocked by it.
 */
export const recordAudit = async (
  req,
  { action, resourceType, resourceId, outcome = 'success', details = {}, actor = req.user }
) => {
  try {
    await AuditLog.create({
      actorId: actor?.userId ?? null,
      actorName: actor?.name ?? 'Unauthenticated',
      actorRole: actor?.role ?? 'none',
      action,
      resourceType,
      resourceId: resourceId?.toString() ?? null,
      outcome,
      details,
      ipAddress: req.ip || '',
      userAgent: req.headers['user-agent'] || '',
    });
  } catch (error) {
    logger.error(`AUDIT WRITE FAILED for ${action}`, { requestId: req.requestId, code: error.code });
  }
};
