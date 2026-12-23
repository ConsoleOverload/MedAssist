// Shared vocabulary for roles, statuses and clinical categories.
// Values are stored in MongoDB: add new ones freely, but never rename existing ones.

const values = (obj) => Object.freeze(Object.values(obj));

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  RECEPTIONIST: 'receptionist',
  LAB_TECHNICIAN: 'lab_technician',
  PATIENT: 'patient',
});
export const ALL_ROLES = values(ROLES);
export const STAFF_ROLES = Object.freeze(ALL_ROLES.filter((role) => role !== ROLES.PATIENT));

export const APPOINTMENT_STATUS = Object.freeze({
  BOOKED: 'booked',
  ARRIVED: 'arrived',
  IN_CONSULTATION: 'in-consultation',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no-show',
});
export const APPOINTMENT_STATUSES = values(APPOINTMENT_STATUS);

// Statuses that occupy a slot in the doctor's schedule.
export const ACTIVE_APPOINTMENT_STATUSES = Object.freeze([
  APPOINTMENT_STATUS.BOOKED,
  APPOINTMENT_STATUS.ARRIVED,
  APPOINTMENT_STATUS.IN_CONSULTATION,
]);

export const APPOINTMENT_TRANSITIONS = Object.freeze({
  booked: ['arrived', 'in-consultation', 'cancelled', 'no-show'],
  arrived: ['in-consultation', 'cancelled', 'no-show'],
  'in-consultation': ['completed'],
  'no-show': ['arrived'],
  completed: [],
  cancelled: [],
});

/** Which status changes each role may make; the order above still applies. */
export const APPOINTMENT_STATUS_BY_ROLE = Object.freeze({
  receptionist: ['arrived', 'in-consultation', 'completed', 'cancelled', 'no-show'],
  doctor: ['in-consultation', 'completed', 'no-show'],
  patient: ['cancelled'],
});

export const ENCOUNTER_STATUS = Object.freeze({
  DRAFT: 'draft',
  FINALIZED: 'finalized',
  AMENDED: 'amended',
});
export const ENCOUNTER_STATUSES = values(ENCOUNTER_STATUS);
export const SIGNED_ENCOUNTER_STATUSES = Object.freeze([
  ENCOUNTER_STATUS.FINALIZED,
  ENCOUNTER_STATUS.AMENDED,
]);

export const AI_SUMMARY_STATUS = Object.freeze({
  NONE: 'none',
  DRAFT: 'unapproved_draft',
  APPROVED: 'approved_by_clinician',
  REJECTED: 'rejected',
});
export const AI_SUMMARY_STATUSES = values(AI_SUMMARY_STATUS);

// The six-stage lifecycle, in order, plus the two terminal exits.
// `processing` is the stored value for the stage the UI calls "In Processing".
export const LAB_STATUS = Object.freeze({
  ORDERED: 'ordered',
  SAMPLE_COLLECTED: 'sample_collected',
  IN_PROCESSING: 'processing',
  PENDING_VERIFICATION: 'completed_pending_verification',
  VERIFIED: 'verified',
  RELEASED: 'released',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
});
export const LAB_STATUSES = values(LAB_STATUS);

// `abnormal` is kept for results recorded before `low` and `high` existed.
export const LAB_FLAGS = Object.freeze(['normal', 'low', 'high', 'abnormal', 'critical']);
export const LAB_PRIORITIES = Object.freeze(['routine', 'urgent', 'stat']);
export const LAB_CATEGORIES = Object.freeze([
  'Hematology',
  'Biochemistry',
  'Microbiology',
  'Pathology',
  'Immunology',
  'Urinalysis',
  'Respiratory',
]);

export const INVOICE_STATUS = Object.freeze({
  DRAFT: 'draft',
  PENDING: 'pending',
  PARTIALLY_PAID: 'partially_paid',
  PAID: 'paid',
  CANCELLED: 'cancelled',
});
export const INVOICE_STATUSES = values(INVOICE_STATUS);
export const INVOICE_ITEM_CATEGORIES = Object.freeze([
  'consultation',
  'lab',
  'medication',
  'procedure',
  'other',
]);
export const PAYMENT_METHODS = Object.freeze(['cash', 'card', 'insurance', 'bank_transfer', 'online']);

export const SERVICE_CATEGORIES = Object.freeze([
  'consultation',
  'procedure',
  'lab',
  'imaging',
  'nursing',
  'therapy',
]);
export const PRESCRIPTION_STATUSES = Object.freeze(['active', 'completed', 'discontinued']);
export const NOTIFICATION_TYPES = Object.freeze(['appointment', 'lab', 'billing', 'clinical', 'system']);
export const AUDIT_OUTCOMES = Object.freeze(['success', 'failure', 'denied']);
export const GENDERS = Object.freeze(['male', 'female', 'other']);
export const BLOOD_GROUPS = Object.freeze(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']);
