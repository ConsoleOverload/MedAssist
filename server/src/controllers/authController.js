import bcrypt from 'bcrypt';
import { FEATURES } from '../config/features.js';
import { ROLES } from '../constants/domain.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { recordAudit } from '../services/auditService.js';
import { samePhoneFilter } from '../services/patientSearchService.js';
import { nextMrn } from '../services/sequenceService.js';
import { closeUserConnections } from '../services/liveService.js';
import { consumeRefreshCookie, endAllSessions, endSession, startSession } from '../services/sessionService.js';
import { claimRecord } from '../services/signUpCodeService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';
import { passwordVersionOf } from '../utils/token.js';

const profilePaths = [
  { path: 'patientProfile' },
  { path: 'doctorProfile', populate: { path: 'departmentId', select: 'name code' } },
];

const toActor = (user) => ({ userId: user._id, name: user.name, role: user.role });

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const placeholderHash = bcrypt.hashSync('no-such-user', 10);

const loadProfile = async (userId) => {
  const user = await User.findById(userId).populate(profilePaths).lean();
  return user && { ...user, features: FEATURES };
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  const isMatch = await bcrypt.compare(password, user?.password ?? placeholderHash);

  if (!user || !isMatch) {
    await recordAudit(req, {
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      resourceId: user?._id,
      outcome: 'failure',
      details: { reason: user ? 'Incorrect password' : 'Unknown email' },
      actor: user ? toActor(user) : null,
    });
    throw new AppError('Incorrect email or password.', 401);
  }
  if (!user.isActive) {
    await recordAudit(req, {
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      resourceId: user._id,
      outcome: 'denied',
      details: { reason: 'Account deactivated' },
      actor: toActor(user),
    });
    throw new AppError('This account is deactivated. Please contact the clinic administrator.', 403);
  }

  await User.updateOne({ _id: user._id }, { lastLogin: new Date() });
  const accessToken = await startSession(res, user);
  await recordAudit(req, {
    action: 'AUTH_LOGIN_SUCCESS',
    resourceType: 'User',
    resourceId: user._id,
    actor: toActor(user),
  });

  return sendSuccess(res, { user: await loadProfile(user._id), accessToken }, 'Signed in successfully');
};

const KNOWN_PATIENT_MESSAGE =
  'The clinic already has a record with this phone number or email. Ask the front desk for a sign-up code, so that your history stays together.';

const createRecord = async ({ name, email, phone, dateOfBirth, gender }, userId) => {
  // Says nothing about whose record it is: anyone can reach this page.
  const isKnown = await Patient.exists({ $or: [samePhoneFilter(phone), { email }], isActive: true });
  if (isKnown) throw new AppError(KNOWN_PATIENT_MESSAGE, 409);

  const [firstName, ...rest] = name.split(/\s+/);
  const lastName = rest.join(' ') || firstName;
  return Patient.create({ userId, mrn: await nextMrn(), firstName, lastName, dateOfBirth, gender, phone, email });
};

const linkRecord = async ({ signUpCode, dateOfBirth }, userId) => {
  const patient = await claimRecord({ code: signUpCode, dateOfBirth, userId });
  if (patient) return patient;
  const message = 'This code is not valid for this date of birth, or has expired. The front desk can give you a new one.';
  throw new AppError(message, 422, [{ field: 'signUpCode', message }]);
};

/** Public sign-up. Always creates a patient; staff accounts are created by an administrator. */
export const register = async (req, res) => {
  const { name, email, password, phone, signUpCode } = req.body;
  const user = await User.create({ name, email, password, phone, role: ROLES.PATIENT });
  try {
    const patient = await (signUpCode ? linkRecord : createRecord)(req.body, user._id);
    user.patientProfile = patient._id;
    await user.save();
  } catch (error) {
    await User.deleteOne({ _id: user._id }); // do not leave a login without a patient record
    throw error;
  }

  const accessToken = await startSession(res, user);
  await recordAudit(req, {
    action: 'AUTH_REGISTER',
    resourceType: 'User',
    resourceId: user._id,
    details: { linkedToExistingRecord: Boolean(signUpCode) },
    actor: toActor(user),
  });

  return sendSuccess(res, { user: await loadProfile(user._id), accessToken }, 'Registered successfully', 201);
};

export const getMe = async (req, res) => {
  const user = await loadProfile(req.user.userId);
  if (!user) throw notFound('User');
  return sendSuccess(res, user);
};

/** A problem with one field. Not a 401, which would tell the browser that the session has ended. */
const fieldError = (field, message) => new AppError(message, 422, [{ field, message }]);

/** Changes the signed-in person's password and signs them out everywhere except on this browser. */
export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user.userId).select('+password');
  const audit = (action, outcome) =>
    recordAudit(req, { action, resourceType: 'User', resourceId: user._id, outcome });

  if (!(await user.comparePassword(currentPassword))) {
    await audit('AUTH_PASSWORD_CHANGE_FAILED', 'failure');
    throw fieldError('currentPassword', 'This is not your current password.');
  }
  if (newPassword === currentPassword) {
    throw fieldError('newPassword', 'Choose a password that is different from the current one.');
  }

  user.password = newPassword; // hashed by the model
  user.passwordChangedAt = new Date();
  await user.save();

  await endAllSessions(user._id);
  const accessToken = await startSession(res, user);
  // Only once the answer is out, so that this browser reconnects with its new token.
  res.once('finish', () => closeUserConnections(user._id));
  await audit('AUTH_PASSWORD_CHANGED', 'success');
  return sendSuccess(res, { accessToken }, 'Password changed');
};

export const refreshToken = async (req, res) => {
  const { userId, passwordVersion } = await consumeRefreshCookie(req);
  const user = await User.findById(userId).select('role isActive passwordChangedAt').lean();
  if (!user?.isActive) throw new AppError('This account is no longer active.', 401);
  if ((passwordVersion ?? 0) !== passwordVersionOf(user)) {
    throw new AppError('Your password was changed. Please sign in again.', 401);
  }
  return sendSuccess(res, { accessToken: await startSession(res, user) }, 'Session renewed');
};

export const logout = async (req, res) => {
  await endSession(req, res);
  return sendSuccess(res, null, 'Logged out successfully');
};
