export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  RECEPTIONIST: 'receptionist',
  LAB_TECHNICIAN: 'lab_technician',
  PATIENT: 'patient',
});

/**
 * The five roles, in the order a visit meets them. Each has one workspace and one job; what a role
 * may do in detail is decided by the server (server/src/constants/permissions.js).
 */
export const ROLE_INFO = Object.freeze({
  receptionist: {
    label: 'Receptionist',
    workspace: 'Front desk',
    icon: 'concierge',
    summary: 'Registers patients, books and checks them in, and takes payments.',
    limits: 'Cannot see medical history, prescriptions or lab results.',
  },
  doctor: {
    label: 'Doctor',
    workspace: 'Consulting room',
    icon: 'stethoscope',
    summary: 'Sees patients, writes notes, prescribes, orders lab tests and signs the results.',
    limits: 'Cannot take payments or manage accounts.',
  },
  lab_technician: {
    label: 'Lab Technician',
    workspace: 'Laboratory',
    icon: 'biotech',
    summary: 'Collects samples, runs the tests and enters the results for a doctor to sign.',
    limits: 'Cannot sign results or send them to patients.',
  },
  admin: {
    label: 'Administrator',
    workspace: 'Administration',
    icon: 'admin_panel_settings',
    summary: 'Manages staff accounts, services and fees, and reviews the audit trail.',
    limits: 'Cannot open medical records or treat patients.',
  },
  patient: {
    label: 'Patient',
    workspace: 'My health',
    icon: 'favorite',
    summary: 'Books visits and sees their own prescriptions, lab reports and bills.',
    limits: 'Sees only their own records.',
  },
});

export const ROLE_LABELS = Object.freeze(
  Object.fromEntries(Object.entries(ROLE_INFO).map(([role, { label }]) => [role, label]))
);
export const STAFF_ROLES = Object.freeze(Object.keys(ROLE_INFO).filter((role) => role !== ROLES.PATIENT));

export const ROLE_HOME_PATHS = Object.freeze({
  admin: '/admin/dashboard',
  doctor: '/doctor/dashboard',
  receptionist: '/receptionist/dashboard',
  lab_technician: '/lab/queue',
  patient: '/patient/dashboard',
});

/** Each part of the site belongs to exactly one role. */
export const AREA_ROLES = Object.freeze({
  '/admin': ROLES.ADMIN,
  '/doctor': ROLES.DOCTOR,
  '/receptionist': ROLES.RECEPTIONIST,
  '/lab': ROLES.LAB_TECHNICIAN,
  '/patient': ROLES.PATIENT,
});

export const canVisit = (role, path) =>
  Object.entries(AREA_ROLES).some(([area, owner]) => path.startsWith(`${area}/`) && owner === role);
