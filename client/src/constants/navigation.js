import { ROLES } from './roles.js';

const lab = { to: '/lab/queue', label: 'Lab queue', icon: 'biotech' };

/** Sidebar links for each role, grouped into sections. */
export const NAVIGATION = Object.freeze({
  [ROLES.DOCTOR]: [
    {
      title: 'Clinical care',
      items: [
        { to: '/doctor/dashboard', label: 'Today', icon: 'calendar_today' },
        { to: '/doctor/queue', label: 'Waiting room', icon: 'groups' },
        { to: '/doctor/patients', label: 'Patients', icon: 'folder_shared' },
        lab,
      ],
    },
  ],
  [ROLES.RECEPTIONIST]: [
    {
      title: 'Front desk',
      items: [
        { to: '/receptionist/dashboard', label: 'Queue and check-in', icon: 'groups' },
        { to: '/receptionist/booking', label: 'Book appointment', icon: 'edit_calendar' },
        { to: '/receptionist/patients/new', label: 'Register patient', icon: 'person_add' },
        { to: '/receptionist/billing', label: 'Billing', icon: 'receipt_long' },
      ],
    },
  ],
  [ROLES.LAB_TECHNICIAN]: [{ title: 'Laboratory', items: [lab] }],
  [ROLES.PATIENT]: [
    {
      title: 'My health',
      items: [
        { to: '/patient/dashboard', label: 'Overview', icon: 'favorite' },
        { to: '/patient/appointments', label: 'Appointments', icon: 'calendar_today' },
        { to: '/patient/prescriptions', label: 'Prescriptions', icon: 'medication' },
        { to: '/patient/lab-reports', label: 'Lab reports', icon: 'biotech' },
        { to: '/patient/invoices', label: 'Bills', icon: 'receipt_long' },
      ],
    },
  ],
  [ROLES.ADMIN]: [
    {
      title: 'Administration',
      items: [
        { to: '/admin/dashboard', label: 'Overview', icon: 'monitoring' },
        { to: '/admin/staff', label: 'Staff', icon: 'badge' },
        { to: '/admin/services', label: 'Services and fees', icon: 'sell' },
        { to: '/admin/audit', label: 'Audit trail', icon: 'policy' },
      ],
    },
    {
      title: 'Workspaces',
      items: [
        { to: '/doctor/dashboard', label: 'Doctor desk', icon: 'stethoscope' },
        { to: '/receptionist/dashboard', label: 'Reception desk', icon: 'concierge' },
        { to: '/receptionist/billing', label: 'Billing', icon: 'receipt_long' },
        lab,
      ],
    },
  ],
});
