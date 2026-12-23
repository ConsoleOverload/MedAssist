import { ROLES } from './roles.js';

/** Sidebar links for each role, in the order the work usually happens. */
export const NAVIGATION = Object.freeze({
  [ROLES.RECEPTIONIST]: [
    { to: '/receptionist/dashboard', label: 'Check-in and queue', icon: 'groups' },
    { to: '/receptionist/booking', label: 'Book a visit', icon: 'edit_calendar' },
    { to: '/receptionist/patients/new', label: 'Register a patient', icon: 'person_add' },
    { to: '/receptionist/billing', label: 'Billing', icon: 'receipt_long' },
  ],
  [ROLES.DOCTOR]: [
    { to: '/doctor/dashboard', label: "Today's patients", icon: 'calendar_today' },
    { to: '/doctor/results', label: 'Lab results to sign', icon: 'draw' },
    { to: '/doctor/patients', label: 'Patient history', icon: 'folder_shared' },
  ],
  [ROLES.LAB_TECHNICIAN]: [{ to: '/lab/queue', label: 'Test queue', icon: 'biotech' }],
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Overview', icon: 'monitoring' },
    { to: '/admin/staff', label: 'Accounts and roles', icon: 'badge' },
    { to: '/admin/services', label: 'Services and fees', icon: 'sell' },
    { to: '/admin/audit', label: 'Audit trail', icon: 'policy' },
  ],
  [ROLES.PATIENT]: [
    { to: '/patient/dashboard', label: 'Overview', icon: 'favorite' },
    { to: '/patient/appointments', label: 'Appointments', icon: 'calendar_today' },
    { to: '/patient/prescriptions', label: 'Prescriptions', icon: 'medication' },
    { to: '/patient/lab-reports', label: 'Lab reports', icon: 'biotech' },
    { to: '/patient/invoices', label: 'Bills', icon: 'receipt_long' },
  ],
});
