import { z } from 'zod';
import {
  AUDIT_OUTCOMES,
  INVOICE_ITEM_CATEGORIES,
  INVOICE_STATUSES,
  PAYMENT_METHODS,
  SERVICE_CATEGORIES,
} from '../constants/index.js';
import { listQuery, notes, number, objectId, oneOf, optional, optionalText, text } from './common.js';

export const invoiceListQuery = listQuery({
  patientId: optional(objectId('Patient')),
  status: optional(oneOf('Status', INVOICE_STATUSES)),
});

export const createInvoiceBody = z.object({
  patientId: objectId('Patient'),
  appointmentId: optional(objectId('Appointment')),
  encounterId: optional(objectId('Encounter')),
  items: z
    .array(
      z.object({
        description: text('Description', 300),
        category: optional(oneOf('Category', INVOICE_ITEM_CATEGORIES)),
        quantity: optional(number('Quantity', 1, 10000).int('Quantity must be a whole number')),
        unitPrice: number('Unit price', 0, 10000000),
      })
    )
    .min(1, 'Add at least one line item')
    .max(100),
  discount: optional(number('Discount', 0, 10000000)),
  tax: optional(number('Tax', 0, 10000000)),
});

export const recordPaymentBody = z.object({
  amount: number('Payment amount', 0.01, 10000000),
  method: optional(oneOf('Payment method', PAYMENT_METHODS)),
  transactionReference: notes('Reference', 100),
  notes: notes('Notes', 1000),
});

const departmentFields = {
  name: text('Department name', 100),
  code: text('Department code', 20).transform((value) => value.toUpperCase()),
  description: notes('Description', 500),
  color: optional(z.string().regex(/^#[\da-f]{6}$/i, 'Color must look like #006398')),
  icon: optionalText('Icon', 60),
};
export const createDepartmentBody = z.object(departmentFields);
export const updateDepartmentBody = z.object(departmentFields).partial();

const serviceFields = {
  name: text('Service name', 200),
  code: text('Service code', 40).transform((value) => value.toUpperCase()),
  departmentId: objectId('Department'),
  category: optional(oneOf('Category', SERVICE_CATEGORIES)),
  fee: number('Fee', 0, 10000000),
  durationMinutes: optional(number('Duration', 5, 1440)),
  description: notes('Description', 1000),
};
export const createServiceBody = z.object(serviceFields);
export const updateServiceBody = z.object(serviceFields).partial();

export const serviceListQuery = z.object({
  departmentId: optional(objectId('Department')),
  category: optional(oneOf('Category', SERVICE_CATEGORIES)),
});

export const auditListQuery = listQuery({
  action: optionalText('Action', 60),
  resourceType: optionalText('Resource type', 60),
  outcome: optional(oneOf('Outcome', AUDIT_OUTCOMES)),
});

export const dashboardQuery = z.object({
  view: optional(oneOf('View', ['doctor', 'receptionist'])),
});

export const notificationParams = z.object({ id: z.union([z.literal('all'), objectId()]) });
