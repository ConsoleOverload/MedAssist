import { Navigate, Route, Routes } from 'react-router-dom';
import { PatientAppointments } from './PatientAppointments.jsx';
import { PatientDashboard } from './PatientDashboard.jsx';
import { PatientInvoices } from './PatientInvoices.jsx';
import { PatientLabReports } from './PatientLabReports.jsx';
import { PatientPrescriptions } from './PatientPrescriptions.jsx';

const PatientRoutes = () => (
  <Routes>
    <Route path="dashboard" element={<PatientDashboard />} />
    <Route path="appointments" element={<PatientAppointments />} />
    <Route path="prescriptions" element={<PatientPrescriptions />} />
    <Route path="lab-reports" element={<PatientLabReports />} />
    <Route path="invoices" element={<PatientInvoices />} />
    <Route path="*" element={<Navigate to="/patient/dashboard" replace />} />
  </Routes>
);

export default PatientRoutes;
