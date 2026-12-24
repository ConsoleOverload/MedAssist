import { ROLES, STAFF_ROLES } from '../constants/domain.js';
import { PERMISSIONS } from '../constants/permissions.js';
import { Doctor } from '../models/Doctor.js';
import { User } from '../models/User.js';
import { recordAudit } from '../services/auditService.js';
import { closeUserConnections } from '../services/liveService.js';
import { endAllSessions } from '../services/sessionService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { containsRegex, paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const LAST_ADMIN_MESSAGE = 'You cannot deactivate the last active administrator.';

const countActiveAdmins = () => User.countDocuments({ role: ROLES.ADMIN, isActive: true });

export const listUsers = async (req, res) => {
  const { role, type, search, page, limit } = req.query;
  const filter = {};
  if (type) filter.role = type === 'patient' ? ROLES.PATIENT : { $in: STAFF_ROLES };
  if (role) filter.role = role;
  if (search) {
    const regex = containsRegex(search);
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const { items, meta } = await paginate(User, filter, {
    page,
    limit,
    sort: { createdAt: -1 },
    populate: [
      { path: 'patientProfile', select: 'mrn' },
      {
        path: 'doctorProfile',
        select: 'licenseNumber specialties departmentId',
        populate: { path: 'departmentId', select: 'name code' },
      },
    ],
  });
  return sendSuccess(res, items, 'Users retrieved', 200, meta);
};

/** The live permission list, so what administrators read always matches what is enforced. */
export const listPermissions = async (req, res) =>
  sendSuccess(
    res,
    Object.entries(PERMISSIONS).map(([key, { group, label, roles, own = [] }]) => ({
      key,
      group,
      label,
      roles,
      own,
    }))
  );

export const createStaff = async (req, res) => {
  const { name, email, password, role, phone, ...doctorFields } = req.body;
  const user = new User({ name, email, password, role, phone });

  if (role === ROLES.DOCTOR) {
    const doctor = new Doctor({ userId: user._id, ...doctorFields });
    user.doctorProfile = doctor._id;
    await user.save();
    try {
      await doctor.save();
    } catch (error) {
      await User.deleteOne({ _id: user._id }); // e.g. duplicate license number
      throw error;
    }
  } else {
    await user.save();
  }

  await recordAudit(req, {
    action: 'STAFF_USER_CREATE',
    resourceType: 'User',
    resourceId: user._id,
    details: { role },
  });

  const { password: _password, ...created } = user.toObject();
  return sendSuccess(res, created, 'Staff account created', 201);
};

export const toggleUserStatus = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw notFound('User');

  const isDeactivatingAdmin = user.role === ROLES.ADMIN && user.isActive;
  if (isDeactivatingAdmin && (await countActiveAdmins()) <= 1) {
    throw new AppError(LAST_ADMIN_MESSAGE, 400);
  }

  user.isActive = !user.isActive;
  await user.save();
  // Otherwise patients could still book a doctor who can no longer sign in.
  if (user.doctorProfile) await Doctor.updateOne({ _id: user.doctorProfile }, { isActive: user.isActive });

  // Two administrators deactivating each other at the same moment would both pass the check above.
  if (isDeactivatingAdmin && (await countActiveAdmins()) === 0) {
    user.isActive = true;
    await user.save();
    throw new AppError(LAST_ADMIN_MESSAGE, 400);
  }
  if (!user.isActive) {
    await endAllSessions(user._id);
    closeUserConnections(user._id);
  }

  await recordAudit(req, {
    action: user.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    resourceType: 'User',
    resourceId: user._id,
  });
  return sendSuccess(res, user, `Account ${user.isActive ? 'activated' : 'deactivated'}`);
};
