import { INVOICE_STATUS, ROLES } from '../constants/domain.js';
import { PATIENT_BILLING, withName, withPatient } from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Encounter } from '../models/Encounter.js';
import { Invoice } from '../models/Invoice.js';
import { Patient } from '../models/Patient.js';
import { recordAudit } from '../services/auditService.js';
import { createOnce, requestKey } from '../services/createOnce.js';
import { publishLive } from '../services/liveService.js';
import { notify } from '../services/notificationService.js';
import { nextInvoiceNumber, nextReceiptNumber } from '../services/sequenceService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { money, toPaise, toRupees } from '../utils/money.js';
import { paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const details = [
  withPatient(PATIENT_BILLING),
  { path: 'appointmentId', select: 'appointmentNumber appointmentDate' },
  withName('createdBy'),
];

export const listInvoices = async (req, res) => {
  const { patientId, status, page, limit } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (req.user.role === ROLES.PATIENT) {
    if (!req.user.patientId) return sendSuccess(res, []);
    filter.patientId = req.user.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }

  const { items, meta } = await paginate(Invoice, filter, {
    page,
    limit,
    sort: { createdAt: -1 },
    populate: details,
  });
  return sendSuccess(res, items, 'Invoices retrieved', 200, meta);
};

export const getInvoiceById = async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === ROLES.PATIENT) filter.patientId = req.user.patientId ?? null;

  const invoice = await Invoice.findOne(filter).populate(details).lean();
  if (!invoice) throw notFound('Invoice');
  return sendSuccess(res, invoice);
};

export const createInvoice = async (req, res) => {
  const { patientId, appointmentId, encounterId } = req.body;
  const [patient, appointment, encounter] = await Promise.all([
    Patient.findById(patientId).select('userId').lean(),
    appointmentId && Appointment.exists({ _id: appointmentId, patientId }),
    encounterId && Encounter.exists({ _id: encounterId, patientId }),
  ]);
  if (!patient) throw notFound('Patient');
  if ((appointmentId && !appointment) || (encounterId && !encounter)) {
    throw new AppError('This visit does not belong to the selected patient.', 422);
  }

  // Amounts are always worked out here; totals sent by the browser are ignored.
  const lines = req.body.items.map(({ quantity = 1, unitPrice, ...item }) => ({
    ...item,
    quantity,
    unitPaise: toPaise(unitPrice),
  }));
  const items = lines.map(({ unitPaise, ...item }) => ({
    ...item,
    unitPrice: toRupees(unitPaise),
    amount: toRupees(item.quantity * unitPaise),
  }));
  const subtotalPaise = lines.reduce((sum, { quantity, unitPaise }) => sum + quantity * unitPaise, 0);
  const discountPaise = toPaise(req.body.discount ?? 0);
  const taxPaise = toPaise(req.body.tax ?? 0);
  if (discountPaise > subtotalPaise) throw new AppError('The discount cannot be more than the subtotal.', 422);
  const totalAmount = toRupees(subtotalPaise - discountPaise + taxPaise);

  const { record: invoice, isRepeat } = await createOnce(
    Invoice,
    { requestId: req.body.requestId, userId: req.user.userId },
    async (key) =>
      Invoice.create({
        requestKey: key,
        invoiceNumber: await nextInvoiceNumber(),
        patientId,
        appointmentId,
        encounterId,
        items,
        subtotal: toRupees(subtotalPaise),
        discount: toRupees(discountPaise),
        tax: toRupees(taxPaise),
        totalAmount,
        paidAmount: 0,
        balanceAmount: totalAmount,
        status: totalAmount === 0 ? INVOICE_STATUS.PAID : INVOICE_STATUS.PENDING,
        createdBy: req.user.userId,
      })
  );
  if (isRepeat) return sendSuccess(res, invoice, 'Invoice created');
  publishLive('billing');

  await notify({
    userId: patient.userId,
    title: 'New invoice',
    message: `Invoice ${invoice.invoiceNumber} for ${money(totalAmount)} has been issued.`,
    type: 'billing',
    link: '/patient/invoices',
  });
  await recordAudit(req, {
    action: 'INVOICE_CREATE',
    resourceType: 'Invoice',
    resourceId: invoice._id,
    details: { invoiceNumber: invoice.invoiceNumber, totalAmount },
  });
  return sendSuccess(res, invoice, 'Invoice created', 201);
};

export const recordPayment = async (req, res) => {
  const { method = 'cash', transactionReference = '', notes = '' } = req.body;
  const amountPaise = toPaise(req.body.amount);
  const amount = toRupees(amountPaise);

  // A repeat of a payment that already went through returns the invoice as it stands.
  const key = req.body.requestId && requestKey(req.user.userId, req.body.requestId);
  const findRepeat = () =>
    key && Invoice.findOne({ _id: req.params.id, 'payments.requestKey': key }).populate(details).lean();
  const repeat = await findRepeat();
  if (repeat) return sendSuccess(res, repeat, 'This payment is already recorded.');

  const invoice = await Invoice.findById(req.params.id).lean();
  if (!invoice) throw notFound('Invoice');
  if ([INVOICE_STATUS.PAID, INVOICE_STATUS.CANCELLED].includes(invoice.status)) {
    throw new AppError(`This invoice is already ${invoice.status}.`, 409);
  }
  if (amountPaise > toPaise(invoice.balanceAmount)) {
    throw new AppError(
      `The payment is more than the balance due (${money(invoice.balanceAmount)}).`,
      422
    );
  }

  const receiptNumber = await nextReceiptNumber();
  const paidPaise = toPaise(invoice.paidAmount) + amountPaise;
  const paidAmount = toRupees(paidPaise);
  const balanceAmount = toRupees(toPaise(invoice.totalAmount) - paidPaise);

  // Matching on the previous paidAmount stops two cashiers recording the same payment at once.
  const updated = await Invoice.findOneAndUpdate(
    { _id: invoice._id, paidAmount: invoice.paidAmount, status: invoice.status },
    {
      $push: {
        payments: {
          receiptNumber,
          amount,
          method,
          transactionReference,
          notes,
          paidAt: new Date(),
          receivedBy: req.user.userId,
          requestKey: key || undefined,
        },
      },
      $set: {
        paidAmount,
        balanceAmount,
        status: balanceAmount <= 0 ? INVOICE_STATUS.PAID : INVOICE_STATUS.PARTIALLY_PAID,
      },
    },
    { returnDocument: 'after', runValidators: true }
  ).populate(details);
  if (!updated) {
    const sameRequest = await findRepeat();
    if (sameRequest) return sendSuccess(res, sameRequest, 'This payment is already recorded.');
    throw new AppError('Another payment was just recorded on this invoice. Please refresh and check.', 409);
  }

  publishLive('billing');
  await recordAudit(req, {
    action: 'PAYMENT_RECORD',
    resourceType: 'Invoice',
    resourceId: updated._id,
    details: { amount, method, receiptNumber, remainingBalance: balanceAmount },
  });
  return sendSuccess(res, updated, `Payment of ${money(amount)} recorded. Receipt: ${receiptNumber}`);
};
