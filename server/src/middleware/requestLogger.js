import { randomUUID } from 'crypto';
import { logger } from '../utils/logger.js';

export const requestLogger = (req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader('x-request-id', req.requestId);

  const start = Date.now();
  // Query strings are left out on purpose: searches contain patient names and phone numbers.
  const path = req.originalUrl.split('?')[0];
  res.on('finish', () => {
    logger.info(`${req.method} ${path} ${res.statusCode} - ${Date.now() - start}ms [${req.requestId}]`);
  });

  next();
};
