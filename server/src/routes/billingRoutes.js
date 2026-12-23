import express from 'express';
import {
  createInvoice,
  getInvoiceById,
  listInvoices,
  recordPayment,
} from '../controllers/billingController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { can } from '../middleware/rbac.js';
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
  can('billing.view'),
  validate({ query: invoiceListQuery }),
  asyncHandler(listInvoices)
);
router.get(
  '/:id',
  can('billing.view'),
  validate({ params: idParams }),
  asyncHandler(getInvoiceById)
);
router.post(
  '/',
  can('billing.manage'),
  validate({ body: createInvoiceBody }),
  asyncHandler(createInvoice)
);
router.post(
  '/:id/payments',
  can('billing.manage'),
  validate({ params: idParams, body: recordPaymentBody }),
  asyncHandler(recordPayment)
);

export default router;
