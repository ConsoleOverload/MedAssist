import express from 'express';
import { ALL_ROLES } from '../constants/index.js';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { dashboardQuery } from '../validators/operationsValidators.js';

const router = express.Router();

router.use(authenticate, authorize(...ALL_ROLES));

router.get('/stats', validate({ query: dashboardQuery }), asyncHandler(getDashboardStats));

export default router;
