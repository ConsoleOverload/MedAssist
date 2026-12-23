import express from 'express';
import { ALL_ROLES, ROLES } from '../constants/index.js';
import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from '../controllers/catalogController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { createDepartmentBody, updateDepartmentBody } from '../validators/operationsValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(...ALL_ROLES), asyncHandler(listDepartments));
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createDepartmentBody }),
  asyncHandler(createDepartment)
);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParams, body: updateDepartmentBody }),
  asyncHandler(updateDepartment)
);
router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParams }),
  asyncHandler(deleteDepartment)
);

export default router;
