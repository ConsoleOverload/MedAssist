import { ROLES } from '../constants/index.js';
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

export const getDashboardStats = async (req, res) => {
  // Administrators may open the doctor and reception desks, which need those desks' data.
  const isAdminView = req.user.role === ROLES.ADMIN && req.query.view;
  const role = isAdminView ? req.query.view : req.user.role;
  return sendSuccess(res, await loaders[role](req.user));
};
