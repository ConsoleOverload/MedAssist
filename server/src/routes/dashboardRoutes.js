import express from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.get('/stats', asyncHandler(getDashboardStats));

export default router;
