import express from 'express';
import { ALL_ROLES } from '../constants/index.js';
import { getMyNotifications, markAsRead } from '../controllers/notificationController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { notificationParams } from '../validators/operationsValidators.js';

const router = express.Router();

router.use(authenticate, authorize(...ALL_ROLES));

router.get('/', asyncHandler(getMyNotifications));
router.patch('/:id/read', validate({ params: notificationParams }), asyncHandler(markAsRead));

export default router;
