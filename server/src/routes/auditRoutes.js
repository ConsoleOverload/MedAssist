import express from 'express';
import { ROLES } from '../constants/index.js';
import { listAuditLogs } from '../controllers/auditController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { auditListQuery } from '../validators/operationsValidators.js';

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate({ query: auditListQuery }), asyncHandler(listAuditLogs));

export default router;
