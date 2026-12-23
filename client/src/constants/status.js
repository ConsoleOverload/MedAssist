// Every status shown in the app gets its wording, color tone and icon here, so the same state
// looks the same on every screen. Tones are defined in components/ui/Badge.jsx.

export const APPOINTMENT_STATUS = Object.freeze({
  booked: { label: 'Booked', tone: 'info', icon: 'event' },
  arrived: { label: 'Waiting', tone: 'attention', icon: 'schedule' },
  'in-consultation': { label: 'In room', tone: 'active', icon: 'stethoscope' },
  completed: { label: 'Completed', tone: 'success', icon: 'check_circle' },
  cancelled: { label: 'Cancelled', tone: 'neutral', icon: 'event_busy' },
  'no-show': { label: 'No-show', tone: 'neutral', icon: 'person_off' },
});

export const LAB_STATUS = Object.freeze({
  ordered: { label: 'Ordered', tone: 'info', icon: 'assignment' },
  sample_collected: { label: 'Sample collected', tone: 'info', icon: 'colorize' },
  processing: { label: 'In processing', tone: 'active', icon: 'science' },
  completed_pending_verification: { label: 'Needs verification', tone: 'attention', icon: 'rule' },
  verified: { label: 'Verified', tone: 'success', icon: 'verified' },
  released: { label: 'Released', tone: 'success', icon: 'task_alt' },
  cancelled: { label: 'Cancelled', tone: 'neutral', icon: 'block' },
  rejected: { label: 'Rejected', tone: 'danger', icon: 'block' },
});

/** The six lab stages in working order. */
export const LAB_STAGES = Object.freeze([
  'ordered',
  'sample_collected',
  'processing',
  'completed_pending_verification',
  'verified',
  'released',
]);

export const LAB_FLAG = Object.freeze({
  normal: { label: 'Normal', tone: 'success', icon: 'check' },
  low: { label: 'Low', tone: 'attention', icon: 'arrow_downward' },
  high: { label: 'High', tone: 'attention', icon: 'arrow_upward' },
  abnormal: { label: 'Abnormal', tone: 'attention', icon: 'priority_high' },
  critical: { label: 'Critical', tone: 'danger', icon: 'warning' },
});

export const LAB_PRIORITY = Object.freeze({
  routine: { label: 'Routine', tone: 'neutral' },
  urgent: { label: 'Urgent', tone: 'attention', icon: 'priority_high' },
  stat: { label: 'STAT', tone: 'danger', icon: 'bolt' },
});

export const INVOICE_STATUS = Object.freeze({
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'Unpaid', tone: 'danger', icon: 'pending' },
  partially_paid: { label: 'Part paid', tone: 'attention', icon: 'incomplete_circle' },
  paid: { label: 'Paid', tone: 'success', icon: 'check_circle' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
});

export const ENCOUNTER_STATUS = Object.freeze({
  draft: { label: 'Draft', tone: 'attention', icon: 'edit_note' },
  finalized: { label: 'Signed', tone: 'success', icon: 'verified' },
  amended: { label: 'Amended', tone: 'info', icon: 'history_edu' },
});

export const PRESCRIPTION_STATUS = Object.freeze({
  active: { label: 'Active', tone: 'success', icon: 'medication' },
  completed: { label: 'Completed', tone: 'neutral' },
  discontinued: { label: 'Stopped', tone: 'neutral' },
});

export const AUDIT_OUTCOME = Object.freeze({
  success: { label: 'Success', tone: 'success' },
  failure: { label: 'Failure', tone: 'attention' },
  denied: { label: 'Denied', tone: 'danger' },
});

export const ACCOUNT_STATUS = Object.freeze({
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Deactivated', tone: 'neutral' },
});

/** Turns one of the maps above into <Select> options. */
export const toOptions = (map, keys = Object.keys(map)) =>
  keys.map((value) => ({ value, label: map[value].label ?? map[value] }));
