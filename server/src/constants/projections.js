// Shared populate options, so each screen loads only the patient fields it needs.

export const PATIENT_SUMMARY = 'firstName lastName mrn dateOfBirth gender phone';
export const PATIENT_CLINICAL = `${PATIENT_SUMMARY} bloodGroup allergies medicalHistory`;
export const PATIENT_BILLING = `${PATIENT_SUMMARY} email insuranceProvider insurancePolicyNumber`;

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
