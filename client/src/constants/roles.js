export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  RECEPTIONIST: 'receptionist',
  LAB_TECHNICIAN: 'lab_technician',
  PATIENT: 'patient',
});

export const ROLE_LABELS = Object.freeze({
  admin: 'Administrator',
  doctor: 'Doctor',
  receptionist: 'Receptionist',
  lab_technician: 'Lab Technician',
  patient: 'Patient',
});

export const ROLE_HOME_PATHS = Object.freeze({
  admin: '/admin/dashboard',
  doctor: '/doctor/dashboard',
  receptionist: '/receptionist/dashboard',
  lab_technician: '/lab/queue',
  patient: '/patient/dashboard',
});

export const STAFF_ROLES = Object.freeze(['doctor', 'receptionist', 'lab_technician', 'admin']);

/** Which roles may open each part of the site. The API enforces the same rules on its own. */
export const AREA_ROLES = Object.freeze({
  '/admin': [ROLES.ADMIN],
  '/doctor': [ROLES.DOCTOR, ROLES.ADMIN],
  '/receptionist': [ROLES.RECEPTIONIST, ROLES.ADMIN],
  '/lab': [ROLES.LAB_TECHNICIAN, ROLES.DOCTOR, ROLES.ADMIN],
  '/patient': [ROLES.PATIENT],
});

export const canVisit = (role, path) =>
  Object.entries(AREA_ROLES).some(([area, roles]) => path.startsWith(`${area}/`) && roles.includes(role));
