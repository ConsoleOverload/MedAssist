import { ROLES } from '../constants/domain.js';
import {
  getAdminDashboard,
  getDoctorDashboard,
  getLabDashboard,
  getPatientDashboard,
  getReceptionDashboard,
} from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

const loaders = {
  [ROLES.ADMIN]: getAdminDashboard,
  [ROLES.DOCTOR]: getDoctorDashboard,
  [ROLES.RECEPTIONIST]: getReceptionDashboard,
  [ROLES.LAB_TECHNICIAN]: getLabDashboard,
  [ROLES.PATIENT]: getPatientDashboard,
};

/** Each role has exactly one dashboard. */
export const getDashboardStats = async (req, res) =>
  sendSuccess(res, await loaders[req.user.role](req.user));
