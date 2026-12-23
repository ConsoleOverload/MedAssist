import { ENV } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { sendError } from '../utils/response.js';

const FIELD_LABELS = {
  email: 'email address',
  mrn: 'MRN',
  licenseNumber: 'license number',
  accessionNumber: 'accession number',
  code: 'code',
  name: 'name',
};

/** Maps an error to { status, message, details } that is safe to send to the browser. */
const describe = (err) => {
  if (err.name === 'AppError') {
    return { status: err.statusCode, message: err.message, details: err.details };
  }
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.entries(err.errors).map(([field, e]) => ({ field, message: e.message }));
    return { status: 422, message: 'Some fields are not valid.', details };
  }
  if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || {});
    if (keys.includes('startTime')) {
      return { status: 409, message: 'That time slot has just been taken. Please choose another.' };
    }
    const label = FIELD_LABELS[keys[0]] || 'value';
    return { status: 409, message: `A record with this ${label} already exists.` };
  }
  if (err.name === 'CastError') return { status: 400, message: 'The request contains an invalid ID.' };
  if (err.type === 'entity.parse.failed') return { status: 400, message: 'The request is not valid JSON.' };
  if (err.type === 'entity.too.large') return { status: 413, message: 'The request is too large.' };
  return { status: 500, message: 'Something went wrong on our side. Please try again.' };
};

// Express identifies error handlers by their four arguments.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const { status, message, details } = describe(err);

  if (status >= 500) {
    // The message is omitted because database errors can quote patient data.
    logger.error(`Unhandled ${err.name || 'Error'} at ${req.method} ${req.originalUrl.split('?')[0]}`, {
      requestId: req.requestId,
      code: err.code,
      stack: String(err.stack || '').split('\n').filter((line) => /^\s+at /.test(line)),
      ...(ENV.NODE_ENV === 'development' ? { message: err.message } : {}),
    });
  }

  return sendError(res, message, status, { details, meta: { requestId: req.requestId } });
};
