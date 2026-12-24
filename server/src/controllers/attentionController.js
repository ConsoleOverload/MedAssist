import { FEATURES } from '../config/features.js';
import { SIGNED_ENCOUNTER_STATUSES } from '../constants/domain.js';
import { Encounter } from '../models/Encounter.js';
import { recordAudit } from '../services/auditService.js';
import { getNeedsAttention, settleFollowUp } from '../services/missedCareService.js';
import { notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

const requireFeature = () => {
  if (!FEATURES.missedCare) throw notFound('This feature');
};

export const listNeedsAttention = async (req, res) => {
  requireFeature();
  return sendSuccess(res, await getNeedsAttention(req.user));
};

export const settleFollowUpById = async (req, res) => {
  requireFeature();
  const { id } = req.params;
  if (!(await Encounter.exists({ _id: id, status: { $in: SIGNED_ENCOUNTER_STATUSES } }))) {
    throw notFound('Follow-up');
  }
  await settleFollowUp(id, { userId: req.user.userId, reason: req.body.reason });
  await recordAudit(req, { action: 'FOLLOW_UP_SETTLED', resourceType: 'Encounter', resourceId: id });
  return sendSuccess(res, null, 'Follow-up removed from the list');
};
