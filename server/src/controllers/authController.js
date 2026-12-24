import bcrypt from 'bcrypt';
import { FEATURES } from '../config/features.js';
import { ROLES } from '../constants/domain.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { recordAudit } from '../services/auditService.js';
import { nextMrn } from '../services/sequenceService.js';
import { consumeRefreshCookie, endSession, startSession } from '../services/sessionService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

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

/** Public sign-up. Always creates a patient; staff accounts are created by an administrator. */
export const register = async (req, res) => {
  const { name, email, password, phone, dateOfBirth, gender } = req.body;

  const [firstName, ...rest] = name.split(/\s+/);
  const user = new User({ name, email, password, phone, role: ROLES.PATIENT });
  const patient = new Patient({
    userId: user._id,
    mrn: await nextMrn(),
    firstName,
    lastName: rest.join(' ') || firstName,
    dateOfBirth,
    gender,
    phone,
    email,
  });
  user.patientProfile = patient._id;

  await user.save();
  try {
    await patient.save();
  } catch (error) {
    await User.deleteOne({ _id: user._id }); // do not leave a login without a patient record
    throw error;
  }

  const accessToken = await startSession(res, user);
  await recordAudit(req, {
    action: 'AUTH_REGISTER',
    resourceType: 'User',
    resourceId: user._id,
    actor: toActor(user),
  });

  return sendSuccess(res, { user: await loadProfile(user._id), accessToken }, 'Registered successfully', 201);
};

export const getMe = async (req, res) => {
  const user = await loadProfile(req.user.userId);
  if (!user) throw notFound('User');
  return sendSuccess(res, user);
};

export const refreshToken = async (req, res) => {
  const userId = await consumeRefreshCookie(req);
  const user = await User.findById(userId).select('role isActive').lean();
  if (!user?.isActive) throw new AppError('This account is no longer active.', 401);
  return sendSuccess(res, { accessToken: await startSession(res, user) }, 'Session renewed');
};

export const logout = async (req, res) => {
  await endSession(req, res);
  return sendSuccess(res, null, 'Logged out successfully');
};
