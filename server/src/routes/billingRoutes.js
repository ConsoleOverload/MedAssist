import express from 'express';
import { ROLES } from '../constants/index.js';
import {
  createInvoice,
  getInvoiceById,
  listInvoices,
  recordPayment,
} from '../controllers/billingController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createInvoiceBody,
  invoiceListQuery,
  recordPaymentBody,
} from '../validators/operationsValidators.js';
import { idParams } from '../validators/common.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ query: invoiceListQuery }),
  asyncHandler(listInvoices)
);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.PATIENT),
  validate({ params: idParams }),
  asyncHandler(getInvoiceById)
);
router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST),
  validate({ body: createInvoiceBody }),
  asyncHandler(createInvoice)
);
router.post(
  '/:id/payments',
  authorize(ROLES.ADMIN, ROLES.RECEPTIONIST),
  validate({ params: idParams, body: recordPaymentBody }),
  asyncHandler(recordPayment)
);

export default router;
