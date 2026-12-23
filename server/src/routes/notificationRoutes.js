import express from 'express';
import { getMyNotifications, markAsRead } from '../controllers/notificationController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { notificationParams } from '../validators/operationsValidators.js';

const router = express.Router();

router.use(authenticate);

router.get('/', asyncHandler(getMyNotifications));
router.patch('/:id/read', validate({ params: notificationParams }), asyncHandler(markAsRead));

export default router;
