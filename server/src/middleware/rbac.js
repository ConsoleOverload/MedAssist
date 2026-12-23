import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';

const denied = () => new AppError('You do not have permission to do this.', 403);

export const authorize =
  (...allowedRoles) =>
  (req, res, next) =>
    next(allowedRoles.includes(req.user?.role) ? undefined : denied());

/** Lets patients reach only their own record at /patients/:id. Pair with `authorize`. */
export const requireOwnPatientRecord = (req, res, next) => {
  if (req.user.role !== ROLES.PATIENT) return next();
  const isOwn = Boolean(req.user.patientId) && req.user.patientId === req.params.id;
  return next(isOwn ? undefined : denied());
};
