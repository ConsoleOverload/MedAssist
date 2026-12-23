import { Navigate, Route, Routes } from 'react-router-dom';
import { AppointmentBooking } from './AppointmentBooking.jsx';
import { BillingManagement } from './BillingManagement.jsx';
import { PatientRegistration } from './PatientRegistration.jsx';
import { ReceptionistDashboard } from './ReceptionistDashboard.jsx';

const ReceptionRoutes = () => (
  <Routes>
    <Route path="dashboard" element={<ReceptionistDashboard />} />
    <Route path="booking" element={<AppointmentBooking />} />
    <Route path="patients/new" element={<PatientRegistration />} />
    <Route path="billing" element={<BillingManagement />} />
    <Route path="*" element={<Navigate to="/receptionist/dashboard" replace />} />
  </Routes>
);

export default ReceptionRoutes;
