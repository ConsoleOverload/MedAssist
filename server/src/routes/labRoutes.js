import express from 'express';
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
import { can } from '../middleware/rbac.js';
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

router.get('/', can('lab.view'), validate({ query: labListQuery }), asyncHandler(listLabOrders));
router.get('/:id', can('lab.view'), validate({ params: idParams }), asyncHandler(getLabOrderById));
router.post(
  '/',
  can('lab.order'),
  validate({ body: createLabOrderBody }),
  asyncHandler(createLabOrder)
);
router.patch(
  '/:id/collect-sample',
  can('lab.process'),
  validate({ params: idParams, body: collectSampleBody }),
  asyncHandler(collectSample)
);
router.patch(
  '/:id/start-processing',
  can('lab.process'),
  validate({ params: idParams }),
  asyncHandler(startProcessing)
);
router.post(
  '/:id/enter-results',
  can('lab.process'),
  validate({ params: idParams, body: enterResultsBody }),
  asyncHandler(enterResults)
);
router.patch(
  '/:id/verify',
  can('lab.sign'),
  validate({ params: idParams }),
  asyncHandler(verifyResults)
);
router.patch(
  '/:id/release',
  can('lab.sign'),
  validate({ params: idParams }),
  asyncHandler(releaseResults)
);

export default router;
