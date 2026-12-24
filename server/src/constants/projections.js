// Shared populate options, so each screen loads only the patient fields it needs.

import { ROLES } from './domain.js';

export const PATIENT_SUMMARY = 'firstName lastName mrn dateOfBirth gender phone';
export const PATIENT_CLINICAL = `${PATIENT_SUMMARY} bloodGroup allergies medicalHistory`;
export const PATIENT_BILLING = `${PATIENT_SUMMARY} email insuranceProvider insurancePolicyNumber`;

const CLINICAL_FIELDS = ['bloodGroup', 'allergies', 'medicalHistory'];

/** The patient fields a role may receive. Reception never gets clinical ones. */
export const patientFieldsFor = (role) =>
  role === ROLES.RECEPTIONIST ? PATIENT_BILLING : `${PATIENT_CLINICAL} email`;

export const HIDDEN_FROM_RECEPTION = CLINICAL_FIELDS.map((field) => `-${field}`).join(' ');

export const withoutClinicalFields = (patient) =>
  Object.fromEntries(Object.entries(patient).filter(([field]) => !CLINICAL_FIELDS.includes(field)));

export const withPatient = (select = PATIENT_SUMMARY) => ({ path: 'patientId', select });

export const withDoctor = {
  path: 'doctorId',
  select: 'userId departmentId roomNumber qualification licenseNumber specialties consultationFee',
  populate: [
    { path: 'userId', select: 'name avatar' },
    { path: 'departmentId', select: 'name code color' },
  ],
};

export const withName = (path) => ({ path, select: 'name' });
