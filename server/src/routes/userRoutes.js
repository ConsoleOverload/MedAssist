import express from 'express';
import { ROLES } from '../constants/index.js';
import { createStaff, listUsers, toggleUserStatus } from '../controllers/userController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { createStaffBody, userListQuery } from '../validators/accountValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate({ query: userListQuery }), asyncHandler(listUsers));
router.post('/staff', validate({ body: createStaffBody }), asyncHandler(createStaff));
router.patch('/:id/toggle-status', validate({ params: idParams }), asyncHandler(toggleUserStatus));

export default router;
