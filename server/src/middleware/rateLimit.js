import rateLimit from 'express-rate-limit';
import { ENV } from '../config/env.js';
import { sendError } from '../utils/response.js';

const createLimiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: ENV.AUTH_RATE_LIMIT,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      sendError(res, 'Too many attempts. Please wait 15 minutes and try again.', 429),
    ...options,
  });

// Successful sign-ins do not count, so a busy front desk sharing one IP is not locked out.
export const loginRateLimit = createLimiter({ skipSuccessfulRequests: true });
export const registerRateLimit = createLimiter({});
