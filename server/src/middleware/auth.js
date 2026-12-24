import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { passwordVersionOf, verifyAccessToken } from '../utils/token.js';
import { asyncHandler } from './asyncHandler.js';

/**
 * Requires a valid access token and re-reads the account on each request, so deactivating a
 * user, or changing their role or password, takes effect immediately rather than when the token expires.
 */
export const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Authentication required. Please sign in.', 401);
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new AppError('Your session has expired. Please sign in again.', 401);
  }

  const user = await User.findById(decoded.userId)
    .select('name email role isActive passwordChangedAt patientProfile doctorProfile')
    .lean();
  if (!user || !user.isActive) {
    throw new AppError('This account is no longer active.', 401);
  }
  if ((decoded.passwordVersion ?? 0) !== passwordVersionOf(user)) {
    throw new AppError('Your password was changed. Please sign in again.', 401);
  }

  req.user = {
    userId: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    patientId: user.patientProfile?.toString(),
    doctorId: user.doctorProfile?.toString(),
  };
  next();
});
