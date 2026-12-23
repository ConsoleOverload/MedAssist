import express from 'express';
import { ALL_ROLES, ROLES } from '../constants/index.js';
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from '../controllers/catalogController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createServiceBody,
  serviceListQuery,
  updateServiceBody,
} from '../validators/operationsValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(...ALL_ROLES),
  validate({ query: serviceListQuery }),
  asyncHandler(listServices)
);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createServiceBody }),
  asyncHandler(createService)
);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParams, body: updateServiceBody }),
  asyncHandler(updateService)
);
router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParams }),
  asyncHandler(deleteService)
);

export default router;
