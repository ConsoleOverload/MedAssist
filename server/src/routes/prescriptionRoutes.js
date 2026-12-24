import express from 'express';
import {
  checkPrescription,
  createPrescription,
  generateAIExplanation,
  getPrescriptionById,
  listPrescriptions,
} from '../controllers/prescriptionController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { aiRateLimit } from '../middleware/rateLimit.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { checkPrescriptionBody, createPrescriptionBody, prescriptionListQuery } from '../validators/clinicalValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  can('prescriptions.view'),
  validate({ query: prescriptionListQuery }),
  asyncHandler(listPrescriptions)
);
router.get(
  '/:id',
  can('prescriptions.view'),
  validate({ params: idParams }),
  asyncHandler(getPrescriptionById)
);
router.post(
  '/',
  can('prescriptions.issue'),
  validate({ body: createPrescriptionBody }),
  asyncHandler(createPrescription)
);
router.post(
  '/:id/explain-ai',
  can('prescriptions.view'),
  aiRateLimit,
  validate({ params: idParams }),
  asyncHandler(generateAIExplanation)
);
router.post(
  '/check',
  can('prescriptions.issue'),
  validate({ body: checkPrescriptionBody }),
  asyncHandler(checkPrescription)
);

export default router;
