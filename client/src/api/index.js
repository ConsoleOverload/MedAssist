import { api } from './client.js';

export { ApiError } from './client.js';

export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (details) => api.post('/auth/register', details),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const dashboardApi = {
  /** `view` lets an administrator load the doctor or receptionist desk. */
  getStats: (view) => api.get('/dashboard/stats', { view }),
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
  getQueue: () => api.get('/appointments/queue'),
  book: (data) => api.post('/appointments/book', data),
  updateStatus: (id, status, extra) => api.patch(`/appointments/${id}/status`, { status, ...extra }),
};

export const encounterApi = {
  getByAppointment: (appointmentId) => api.get(`/encounters/appointment/${appointmentId}`),
  saveDraft: (id, data) => api.put(`/encounters/${id}/draft`, data),
  finalize: (id) => api.post(`/encounters/${id}/finalize`),
  generateSummary: (id) => api.post(`/encounters/${id}/ai-summary`),
  approveSummary: (id, approvedText) => api.post(`/encounters/${id}/ai-summary/approve`, { approvedText }),
};

export const prescriptionApi = {
  list: (params) => api.list('/prescriptions', params),
  create: (data) => api.post('/prescriptions', data),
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
  createStaff: (data) => api.post('/users/staff', data),
  toggleUserStatus: (id) => api.patch(`/users/${id}/toggle-status`),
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
