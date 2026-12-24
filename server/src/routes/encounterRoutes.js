import express from 'express';
import {
  approveAISummary,
  finalizeEncounter,
  getEncounterByAppointment,
  listUsualChoices,
  requestAISummary,
  saveEncounterDraft,
} from '../controllers/encounterController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { aiRateLimit } from '../middleware/rateLimit.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentParams,
  approveSummaryBody,
  encounterDraftBody,
  finalizeBody,
} from '../validators/clinicalValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate, can('visits.write'));

router.get('/usual', asyncHandler(listUsualChoices));
router.get(
  '/appointment/:appointmentId',
  validate({ params: appointmentParams }),
  asyncHandler(getEncounterByAppointment)
);
router.put(
  '/:id/draft',
  validate({ params: idParams, body: encounterDraftBody }),
  asyncHandler(saveEncounterDraft)
);
router.post(
  '/:id/finalize',
  validate({ params: idParams, body: finalizeBody }),
  asyncHandler(finalizeEncounter)
);
router.post('/:id/ai-summary', aiRateLimit, validate({ params: idParams }), asyncHandler(requestAISummary));
router.post(
  '/:id/ai-summary/approve',
  validate({ params: idParams, body: approveSummaryBody }),
  asyncHandler(approveAISummary)
);

export default router;
