import { ENV } from '../config/env.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { AppError } from '../utils/AppError.js';
import {
  generateAccessToken,
  generateRefreshToken,
  passwordVersionOf,
  verifyRefreshToken,
} from '../utils/token.js';

const COOKIE_NAME = 'refreshToken';
const SESSION_MS = ENV.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000;
// Two browser tabs may refresh at the same moment, so a replaced token stays valid briefly.
const ROTATION_GRACE_MS = 30 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: ENV.isProduction,
  sameSite: ENV.COOKIE_SAME_SITE,
};

const readSession = async (req) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const { sessionId, userId } = verifyRefreshToken(token);
    return await RefreshSession.findOne({ _id: sessionId, userId });
  } catch {
    return null;
  }
};

/** Signs a user in on this browser: sets the refresh cookie and returns an access token. */
export const startSession = async (res, user) => {
  const passwordVersion = passwordVersionOf(user);
  const session = await RefreshSession.create({
    userId: user._id,
    passwordVersion,
    expiresAt: new Date(Date.now() + SESSION_MS),
  });
  const userId = user._id.toString();
  const refreshToken = generateRefreshToken({ userId, sessionId: session._id.toString() });
  res.cookie(COOKIE_NAME, refreshToken, { ...cookieOptions, maxAge: SESSION_MS });
  return generateAccessToken({ userId, role: user.role, passwordVersion });
};

/** Exchanges a valid refresh cookie for { userId, passwordVersion }, retiring the old cookie. */
export const consumeRefreshCookie = async (req) => {
  const session = await readSession(req);
  const isStale = session?.rotatedAt && Date.now() - session.rotatedAt.getTime() > ROTATION_GRACE_MS;
  if (!session || isStale) {
    throw new AppError('Your session has expired. Please sign in again.', 401);
  }
  if (!session.rotatedAt) {
    session.rotatedAt = new Date();
    await session.save();
  }
  return session;
};

export const endSession = async (req, res) => {
  const session = await readSession(req);
  if (session) await session.deleteOne();
  res.clearCookie(COOKIE_NAME, cookieOptions);
};

export const endAllSessions = (userId) => RefreshSession.deleteMany({ userId });
