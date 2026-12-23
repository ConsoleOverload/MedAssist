import express from 'express';
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from '../controllers/catalogController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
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
  can('catalog.view'),
  validate({ query: serviceListQuery }),
  asyncHandler(listServices)
);
router.post(
  '/',
  can('catalog.manage'),
  validate({ body: createServiceBody }),
  asyncHandler(createService)
);
router.put(
  '/:id',
  can('catalog.manage'),
  validate({ params: idParams, body: updateServiceBody }),
  asyncHandler(updateService)
);
router.delete(
  '/:id',
  can('catalog.manage'),
  validate({ params: idParams }),
  asyncHandler(deleteService)
);

export default router;
