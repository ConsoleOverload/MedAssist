import { z } from 'zod';

// Browser forms send '' for untouched fields; treat that as "not provided".
const blankToUndefined = (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

export const optional = (schema) => z.preprocess(blankToUndefined, schema.optional());

export const objectId = (label = 'ID') =>
  z.string(`${label} is required`).regex(/^[a-f\d]{24}$/i, `${label} is not valid`);

export const text = (label, max = 200) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

export const optionalText = (label, max = 200) => optional(text(label, max));

/** Free text that may be deliberately cleared, so '' is kept. */
export const notes = (label, max = 10000) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`).optional();

export const number = (label, min, max) =>
  z.coerce
    .number(`${label} must be a number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be ${max} or less`);

export const optionalNumber = (label, min, max) => optional(number(label, min, max));

export const oneOf = (label, options) => z.enum(options, `${label} is not a valid option`);

export const email = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
  z.email('Enter a valid email address').max(254)
);

export const newPassword = z
  .string('Password is required')
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be 72 characters or fewer');

/** A calendar day. Accepts YYYY-MM-DD or a full ISO string and returns YYYY-MM-DD. */
export const calendarDate = (label) =>
  z
    .string(`${label} is required`)
    .regex(/^\d{4}-\d{2}-\d{2}/, `${label} must be a valid date`)
    .transform((value) => value.slice(0, 10))
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
    }, `${label} must be a valid date`);

export const dateOfBirth = calendarDate('Date of birth').refine(
  (value) => value >= '1900-01-01' && new Date(value) <= new Date(),
  'Date of birth cannot be in the future'
);

export const clockTime = (label) =>
  z.string(`${label} is required`).regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} must be HH:mm`);

/** Identifies one submission, so that sending it again cannot create a second record. */
export const requestId = z.uuid('Request ID is not valid').optional();

export const idParams = z.object({ id: objectId() });

/** Query schema for list endpoints: always has a page and a bounded limit. */
export const listQuery = (fields = {}, { limit = 50, maxLimit = 100 } = {}) =>
  z.object({
    page: optional(z.coerce.number().int().min(1).max(100000)).transform((value) => value ?? 1),
    limit: optional(z.coerce.number().int().min(1)).transform((value) =>
      Math.min(value ?? limit, maxLimit)
    ),
    ...fields,
  });
