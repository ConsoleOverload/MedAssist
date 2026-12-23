import express from 'express';
import { listAuditLogs, verifyAudit } from '../controllers/auditController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { auditListQuery, verifyAuditBody } from '../validators/operationsValidators.js';

const router = express.Router();

router.use(authenticate, can('audit.view'));

router.get('/', validate({ query: auditListQuery }), asyncHandler(listAuditLogs));
router.post('/verify', validate({ body: verifyAuditBody }), asyncHandler(verifyAudit));

export default router;
