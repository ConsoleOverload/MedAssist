import { api } from './client.js';

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (details) => api.post('/auth/register', details),
  getMe: (options) => api.get('/auth/me', undefined, options),
  changePassword: (passwords) => api.post('/auth/change-password', passwords),
  logout: () => api.post('/auth/logout'),
};

export const dashboardApi = {
  /** Returns the figures for the signed-in user's own role. */
  getStats: (options) => api.get('/dashboard/stats', undefined, options),
};

export const patientApi = {
  list: (params, options) => api.list('/patients', params, options),
  getById: (id, options) => api.get(`/patients/${id}`, undefined, options),
  create: (data) => api.post('/patients', data),
  /** A one-time code with which this patient can link an online account to their record. */
  createSignUpCode: (id) => api.post(`/patients/${id}/sign-up-code`),
  getTimeline: (id, options) => api.get(`/patients/${id}/timeline`, undefined, options),
  getCareSummary: (id, options) => api.get(`/patients/${id}/care-summary`, undefined, options),
};

export const doctorApi = {
  list: (options) => api.get('/doctors', undefined, options),
  getSlots: (id, date, options) => api.get(`/doctors/${id}/slots`, { date }, options),
};

export const appointmentApi = {
  list: (params, options) => api.list('/appointments', params, options),
  /** The signed-in patient's place in the queue, or null when they are not waiting. */
  getMyWait: (options) => api.get('/appointments/my-wait', undefined, options),
  book: (data) => api.post('/appointments/book', data),
  updateStatus: (id, status, extra) => api.patch(`/appointments/${id}/status`, { status, ...extra }),
};

export const attentionApi = {
  list: (options) => api.get('/attention', undefined, options),
  settleFollowUp: (encounterId, reason) => api.post(`/attention/follow-ups/${encounterId}/settle`, { reason }),
};

export const encounterApi = {
  getByAppointment: (appointmentId, options) => api.get(`/encounters/appointment/${appointmentId}`, undefined, options),
  /** The medicines and diagnoses the signed-in doctor uses most. */
  getUsualChoices: (options) => api.get('/encounters/usual', undefined, options),
  saveDraft: (id, data) => api.put(`/encounters/${id}/draft`, data),
  finalize: (id, revision) => api.post(`/encounters/${id}/finalize`, { revision }),
  generateSummary: (id) => api.post(`/encounters/${id}/ai-summary`),
  approveSummary: (id, approvedText) => api.post(`/encounters/${id}/ai-summary/approve`, { approvedText }),
};

export const prescriptionApi = {
  list: (params, options) => api.list('/prescriptions', params, options),
  create: (data) => api.post('/prescriptions', data),
  checkSafety: (patientId, medicines, options) =>
    api.post('/prescriptions/check', { patientId, medicines }, options),
  explain: (id) => api.post(`/prescriptions/${id}/explain-ai`),
};

export const labApi = {
  list: (params, options) => api.list('/lab', params, options),
  create: (data) => api.post('/lab', data),
  collectSample: (id, accessionNumber) => api.patch(`/lab/${id}/collect-sample`, { accessionNumber }),
  startProcessing: (id) => api.patch(`/lab/${id}/start-processing`),
  enterResults: (id, data) => api.post(`/lab/${id}/enter-results`, data),
  verify: (id) => api.patch(`/lab/${id}/verify`),
  release: (id) => api.patch(`/lab/${id}/release`),
};

export const billingApi = {
  list: (params, options) => api.list('/billing', params, options),
  create: (data) => api.post('/billing', data),
  recordPayment: (id, data) => api.post(`/billing/${id}/payments`, data),
};

export const notificationApi = {
  getMine: (options) => api.get('/notifications', undefined, options),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`),
};

export const adminApi = {
  listUsers: (params, options) => api.list('/users', params, options),
  listPermissions: (options) => api.get('/users/permissions', undefined, options),
  createStaff: (data) => api.post('/users/staff', data),
  toggleUserStatus: (id) => api.patch(`/users/${id}/toggle-status`),
  verifyAudit: (receipt) => api.post('/audit/verify', { receipt }),
  listAuditLogs: (params, options) => api.list('/audit', params, options),
};

export const catalogApi = {
  listDepartments: (options) => api.get('/departments', undefined, options),
  createDepartment: (data) => api.post('/departments', data),
  listServices: (options) => api.get('/services', undefined, options),
  createService: (data) => api.post('/services', data),
  updateService: (id, data) => api.put(`/services/${id}`, data),
  removeService: (id) => api.delete(`/services/${id}`),
};
