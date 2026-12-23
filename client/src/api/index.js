import { api } from './client.js';

export { ApiError } from './client.js';

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (details) => api.post('/auth/register', details),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const dashboardApi = {
  /** Returns the figures for the signed-in user's own role. */
  getStats: () => api.get('/dashboard/stats'),
};

export const patientApi = {
  list: (params) => api.list('/patients', params),
  getById: (id) => api.get(`/patients/${id}`),
  create: (data) => api.post('/patients', data),
  getTimeline: (id) => api.get(`/patients/${id}/timeline`),
  getCareSummary: (id) => api.get(`/patients/${id}/care-summary`),
};

export const doctorApi = {
  list: () => api.get('/doctors'),
  getSlots: (id, date) => api.get(`/doctors/${id}/slots`, { date }),
};

export const appointmentApi = {
  list: (params) => api.list('/appointments', params),
  /** The signed-in patient's place in the queue, or null when they are not waiting. */
  getMyWait: () => api.get('/appointments/my-wait'),
  book: (data) => api.post('/appointments/book', data),
  updateStatus: (id, status, extra) => api.patch(`/appointments/${id}/status`, { status, ...extra }),
};

export const attentionApi = {
  list: () => api.get('/attention'),
  settleFollowUp: (encounterId, reason) => api.post(`/attention/follow-ups/${encounterId}/settle`, { reason }),
};

export const encounterApi = {
  getByAppointment: (appointmentId) => api.get(`/encounters/appointment/${appointmentId}`),
  /** The medicines and diagnoses the signed-in doctor uses most. */
  getUsualChoices: () => api.get('/encounters/usual'),
  saveDraft: (id, data) => api.put(`/encounters/${id}/draft`, data),
  finalize: (id, revision) => api.post(`/encounters/${id}/finalize`, { revision }),
  generateSummary: (id) => api.post(`/encounters/${id}/ai-summary`),
  approveSummary: (id, approvedText) => api.post(`/encounters/${id}/ai-summary/approve`, { approvedText }),
};

export const prescriptionApi = {
  list: (params) => api.list('/prescriptions', params),
  create: (data) => api.post('/prescriptions', data),
  checkSafety: (patientId, medicines) => api.post('/prescriptions/check', { patientId, medicines }),
  explain: (id) => api.post(`/prescriptions/${id}/explain-ai`),
};

export const labApi = {
  list: (params) => api.list('/lab', params),
  create: (data) => api.post('/lab', data),
  collectSample: (id, accessionNumber) => api.patch(`/lab/${id}/collect-sample`, { accessionNumber }),
  startProcessing: (id) => api.patch(`/lab/${id}/start-processing`),
  enterResults: (id, data) => api.post(`/lab/${id}/enter-results`, data),
  verify: (id) => api.patch(`/lab/${id}/verify`),
  release: (id) => api.patch(`/lab/${id}/release`),
};

export const billingApi = {
  list: (params) => api.list('/billing', params),
  create: (data) => api.post('/billing', data),
  recordPayment: (id, data) => api.post(`/billing/${id}/payments`, data),
};

export const notificationApi = {
  getMine: () => api.get('/notifications'),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`),
};

export const adminApi = {
  listUsers: (params) => api.list('/users', params),
  listPermissions: () => api.get('/users/permissions'),
  createStaff: (data) => api.post('/users/staff', data),
  toggleUserStatus: (id) => api.patch(`/users/${id}/toggle-status`),
  verifyAudit: (receipt) => api.post('/audit/verify', { receipt }),
  listAuditLogs: (params) => api.list('/audit', params),
};

export const catalogApi = {
  listDepartments: () => api.get('/departments'),
  createDepartment: (data) => api.post('/departments', data),
  listServices: () => api.get('/services'),
  createService: (data) => api.post('/services', data),
  updateService: (id, data) => api.put(`/services/${id}`, data),
  removeService: (id) => api.delete(`/services/${id}`),
};
