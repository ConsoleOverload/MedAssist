// Matches the records created by "npm run seed". Imported only by development-only components,
// so these never reach a production build.
export const DEMO_ACCOUNTS = [
  { role: 'receptionist', name: 'Hannah Brooks', email: 'receptionist@medassist.local', password: 'ReceptPass123!' },
  { role: 'doctor', name: 'Dr. Marcus Sterling', email: 'doctor@medassist.local', password: 'DoctorPass123!' },
  { role: 'lab_technician', name: 'Julian Hayes', email: 'labtech@medassist.local', password: 'LabPass123!' },
  { role: 'admin', name: 'Eleanor Vance', email: 'admin@medassist.local', password: 'AdminPass123!' },
  { role: 'patient', name: 'Arthur Pendelton', email: 'patient@medassist.local', password: 'PatientPass123!' },
];
