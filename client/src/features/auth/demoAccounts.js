// Matches the records created by "npm run seed". Imported only by development-only components,
// so these never reach a production build.
export const DEMO_ACCOUNTS = [
  { role: 'doctor', email: 'doctor@medassist.local', password: 'DoctorPass123!' },
  { role: 'receptionist', email: 'receptionist@medassist.local', password: 'ReceptPass123!' },
  { role: 'lab_technician', email: 'labtech@medassist.local', password: 'LabPass123!' },
  { role: 'patient', email: 'patient@medassist.local', password: 'PatientPass123!' },
  { role: 'admin', email: 'admin@medassist.local', password: 'AdminPass123!' },
];
