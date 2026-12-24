import { ROLES } from './domain.js';

const { ADMIN, DOCTOR, RECEPTIONIST, LAB_TECHNICIAN, PATIENT } = ROLES;

/**
 * Who may do what. This is the only place where access is decided: routes ask for a permission
 * by name, and administrators see this same list under Staff > What each role can do.
 *
 * `roles` may do it for any record. `own` may do it only for records that belong to them, which
 * the controllers enforce: a patient's own record, or a doctor's own visits and schedule.
 *
 * Doctors can read every patient's history and sign any lab result, because colleagues cover for
 * each other. They cannot write in, sign or move another doctor's visit.
 */
export const PERMISSIONS = Object.freeze({
  // Front desk
  'patients.register': { group: 'Front desk', label: 'Register new patients', roles: [RECEPTIONIST] },
  'patients.invite': { group: 'Front desk', label: 'Give a patient online access', roles: [RECEPTIONIST] },
  'patients.find': { group: 'Front desk', label: 'Search for patients', roles: [RECEPTIONIST, DOCTOR] },
  'patients.view': {
    group: 'Front desk',
    label: 'See contact and insurance details',
    roles: [RECEPTIONIST, DOCTOR],
    own: [PATIENT],
  },
  'patients.update': {
    group: 'Front desk',
    label: 'Update patient details',
    roles: [RECEPTIONIST, DOCTOR],
  },
  'visits.book': { group: 'Front desk', label: 'Book visits', roles: [RECEPTIONIST], own: [PATIENT] },
  'visits.view': {
    group: 'Front desk',
    label: 'See the schedule',
    roles: [RECEPTIONIST, DOCTOR],
    own: [PATIENT],
  },
  'visits.queue': { group: 'Front desk', label: 'See the waiting room', roles: [RECEPTIONIST, DOCTOR] },
  'visits.myWait': { group: 'Front desk', label: 'See their own waiting time', roles: [], own: [PATIENT] },
  'visits.changeStatus': {
    group: 'Front desk',
    label: 'Move visits along, or cancel them',
    roles: [RECEPTIONIST],
    own: [DOCTOR, PATIENT],
  },
  'billing.manage': {
    group: 'Front desk',
    label: 'Create invoices and record payments',
    roles: [RECEPTIONIST],
  },
  'billing.view': { group: 'Front desk', label: 'See invoices', roles: [RECEPTIONIST], own: [PATIENT] },

  'followUps.settle': {
    group: 'Front desk',
    label: 'Close follow-ups a patient does not need',
    roles: [RECEPTIONIST],
  },

  // Clinical care
  'history.view': { group: 'Clinical care', label: 'See medical history', roles: [DOCTOR], own: [PATIENT] },
  'careSummary.view': { group: 'Clinical care', label: 'See the summary before a visit', roles: [DOCTOR] },
  'visits.write': { group: 'Clinical care', label: 'Write and sign visit notes', roles: [], own: [DOCTOR] },
  'prescriptions.issue': { group: 'Clinical care', label: 'Issue prescriptions', roles: [], own: [DOCTOR] },
  'prescriptions.view': {
    group: 'Clinical care',
    label: 'See prescriptions',
    roles: [DOCTOR],
    own: [PATIENT],
  },

  // Laboratory
  'lab.order': { group: 'Laboratory', label: 'Order lab tests', roles: [DOCTOR] },
  'lab.process': {
    group: 'Laboratory',
    label: 'Collect samples and enter results',
    roles: [LAB_TECHNICIAN],
  },
  'lab.sign': {
    group: 'Laboratory',
    label: 'Verify results and release them to the patient',
    roles: [DOCTOR],
  },
  'lab.view': {
    group: 'Laboratory',
    label: 'See lab orders and reports',
    roles: [LAB_TECHNICIAN, DOCTOR],
    own: [PATIENT],
  },

  // Administration
  'staff.manage': { group: 'Administration', label: 'Create and deactivate accounts', roles: [ADMIN] },
  'catalog.manage': {
    group: 'Administration',
    label: 'Set departments, services and fees',
    roles: [ADMIN],
  },
  'schedules.manage': {
    group: 'Administration',
    label: "Set doctors' working hours",
    roles: [ADMIN],
    own: [DOCTOR],
  },
  'audit.view': { group: 'Administration', label: 'Read the audit trail', roles: [ADMIN] },

  // Shared reference data
  'attention.view': {
    group: 'Everyone',
    label: 'See what is overdue (administrators see numbers only)',
    roles: [DOCTOR, RECEPTIONIST, ADMIN],
  },
  'doctors.view': {
    group: 'Everyone',
    label: 'See doctors and their free times',
    roles: [ADMIN, DOCTOR, RECEPTIONIST, PATIENT],
  },
  'catalog.view': {
    group: 'Everyone',
    label: 'See departments, services and fees',
    roles: [ADMIN, DOCTOR, RECEPTIONIST, LAB_TECHNICIAN, PATIENT],
  },
});

export const isAllowed = (role, permission) => {
  const { roles, own = [] } = PERMISSIONS[permission];
  return roles.includes(role) || own.includes(role);
};
