import express from 'express';
import { listNeedsAttention, settleFollowUpById } from '../controllers/attentionController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { settleFollowUpBody } from '../validators/clinicalValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get('/', can('attention.view'), asyncHandler(listNeedsAttention));
router.post(
  '/follow-ups/:id/settle',
  can('followUps.settle'),
  validate({ params: idParams, body: settleFollowUpBody }),
  asyncHandler(settleFollowUpById)
);

export default router;
