import express from 'express';
import { listAuditLogs } from '../controllers/auditController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { auditListQuery } from '../validators/operationsValidators.js';

const router = express.Router();

router.use(authenticate, can('audit.view'));

router.get('/', validate({ query: auditListQuery }), asyncHandler(listAuditLogs));

export default router;
