import { ROLES } from '../constants/domain.js';
import { PERMISSIONS, isAllowed } from '../constants/permissions.js';
import { AppError } from '../utils/AppError.js';

const denied = () => new AppError('Your role does not include this action.', 403);

/** Allows the request only for roles that hold the named permission (constants/permissions.js). */
export const can = (permission) => {
  if (!PERMISSIONS[permission]) throw new Error(`Unknown permission: ${permission}`);
  return (req, res, next) => next(isAllowed(req.user?.role, permission) ? undefined : denied());
};

/** Lets patients reach only their own record at /patients/:id. Pair with `can`. */
export const requireOwnPatientRecord = (req, res, next) => {
  if (req.user.role !== ROLES.PATIENT) return next();
  const isOwn = Boolean(req.user.patientId) && req.user.patientId === req.params.id;
  return next(isOwn ? undefined : denied());
};
