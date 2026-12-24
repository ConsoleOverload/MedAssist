import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';

const ALGORITHM = 'HS256';

/**
 * Changes whenever the password does. Tokens and sessions carry it, so everything handed out under
 * an older password stops working at once.
 */
export const passwordVersionOf = (user) => user.passwordChangedAt?.getTime() ?? 0;

export const generateAccessToken = (payload) =>
  jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: ENV.JWT_EXPIRES_IN, algorithm: ALGORITHM });

export const generateRefreshToken = ({ userId, sessionId }) =>
  jwt.sign({ userId, sessionId }, ENV.REFRESH_TOKEN_SECRET, {
    expiresIn: `${ENV.REFRESH_TOKEN_DAYS}d`,
    algorithm: ALGORITHM,
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, ENV.JWT_SECRET, { algorithms: [ALGORITHM] });

export const verifyRefreshToken = (token) =>
  jwt.verify(token, ENV.REFRESH_TOKEN_SECRET, { algorithms: [ALGORITHM] });
