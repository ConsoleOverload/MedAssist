import { AuditLog } from '../models/AuditLog.js';
import { containsRegex, paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

export const listAuditLogs = async (req, res) => {
  const { action, resourceType, outcome, page, limit } = req.query;
  const filter = {};
  if (action) filter.action = containsRegex(action);
  if (resourceType) filter.resourceType = resourceType;
  if (outcome) filter.outcome = outcome;

  const { items, meta } = await paginate(AuditLog, filter, {
    page,
    limit,
    sort: { createdAt: -1 },
    populate: [{ path: 'actorId', select: 'name email role' }],
  });
  return sendSuccess(res, items, 'Audit logs retrieved', 200, meta);
};
