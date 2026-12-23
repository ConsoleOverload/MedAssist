import express from 'express';
import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from '../controllers/catalogController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { createDepartmentBody, updateDepartmentBody } from '../validators/operationsValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get('/', can('catalog.view'), asyncHandler(listDepartments));
router.post(
  '/',
  can('catalog.manage'),
  validate({ body: createDepartmentBody }),
  asyncHandler(createDepartment)
);
router.put(
  '/:id',
  can('catalog.manage'),
  validate({ params: idParams, body: updateDepartmentBody }),
  asyncHandler(updateDepartment)
);
router.delete(
  '/:id',
  can('catalog.manage'),
  validate({ params: idParams }),
  asyncHandler(deleteDepartment)
);

export default router;
