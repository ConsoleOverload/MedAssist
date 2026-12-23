import express from 'express';
import { ROLES } from '../constants/index.js';
import {
  createPrescription,
  generateAIExplanation,
  getPrescriptionById,
  listPrescriptions,
} from '../controllers/prescriptionController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { createPrescriptionBody, prescriptionListQuery } from '../validators/clinicalValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.PATIENT),
  validate({ query: prescriptionListQuery }),
  asyncHandler(listPrescriptions)
);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.PATIENT),
  validate({ params: idParams }),
  asyncHandler(getPrescriptionById)
);
router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR),
  validate({ body: createPrescriptionBody }),
  asyncHandler(createPrescription)
);
router.post(
  '/:id/explain-ai',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.PATIENT),
  validate({ params: idParams }),
  asyncHandler(generateAIExplanation)
);

export default router;
