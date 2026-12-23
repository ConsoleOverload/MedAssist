import express from 'express';
import { ROLES } from '../constants/index.js';
import {
  collectSample,
  createLabOrder,
  enterResults,
  getLabOrderById,
  listLabOrders,
  releaseResults,
  startProcessing,
  verifyResults,
} from '../controllers/labController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  collectSampleBody,
  createLabOrderBody,
  enterResultsBody,
  labListQuery,
} from '../validators/clinicalValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB_TECHNICIAN, ROLES.PATIENT),
  validate({ query: labListQuery }),
  asyncHandler(listLabOrders)
);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB_TECHNICIAN, ROLES.PATIENT),
  validate({ params: idParams }),
  asyncHandler(getLabOrderById)
);
router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.DOCTOR),
  validate({ body: createLabOrderBody }),
  asyncHandler(createLabOrder)
);
router.patch(
  '/:id/collect-sample',
  authorize(ROLES.ADMIN, ROLES.LAB_TECHNICIAN),
  validate({ params: idParams, body: collectSampleBody }),
  asyncHandler(collectSample)
);
router.patch(
  '/:id/start-processing',
  authorize(ROLES.ADMIN, ROLES.LAB_TECHNICIAN),
  validate({ params: idParams }),
  asyncHandler(startProcessing)
);
router.post(
  '/:id/enter-results',
  authorize(ROLES.ADMIN, ROLES.LAB_TECHNICIAN),
  validate({ params: idParams, body: enterResultsBody }),
  asyncHandler(enterResults)
);
router.patch(
  '/:id/verify',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB_TECHNICIAN),
  validate({ params: idParams }),
  asyncHandler(verifyResults)
);
router.patch(
  '/:id/release',
  authorize(ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB_TECHNICIAN),
  validate({ params: idParams }),
  asyncHandler(releaseResults)
);

export default router;
