import rateLimit from 'express-rate-limit';
import { ENV } from '../config/env.js';
import { sendError } from '../utils/response.js';

const MINUTE_MS = 60 * 1000;

const createLimiter = ({ message, ...options }) =>
  rateLimit({
    windowMs: 15 * MINUTE_MS,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => sendError(res, message, 429),
    ...options,
  });

const signInLimit = {
  limit: ENV.AUTH_RATE_LIMIT,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
};
// Successful sign-ins do not count, so a busy front desk sharing one IP is not locked out.
export const loginRateLimit = createLimiter({ ...signInLimit, skipSuccessfulRequests: true });
export const registerRateLimit = createLimiter(signInLimit);

/** Per person, and only for failures, so that a stolen session cannot be used to guess the password. */
export const passwordRateLimit = createLimiter({
  ...signInLimit,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.user.userId,
});

/** Per IP address, which a whole clinic may share, so this only stops runaway or hostile clients. */
export const apiRateLimit = createLimiter({
  windowMs: 5 * MINUTE_MS,
  limit: ENV.API_RATE_LIMIT,
  skip: (req) => ENV.API_RATE_LIMIT === 0 || req.path === '/health',
  message: 'Too many requests. Please wait a few minutes and try again.',
});

/** Per person. Each of these calls can cost money. Use after `authenticate`. */
export const aiRateLimit = createLimiter({
  limit: 30,
  keyGenerator: (req) => req.user.userId,
  message: 'You have asked for many AI texts in a short time. Please wait 15 minutes.',
});
