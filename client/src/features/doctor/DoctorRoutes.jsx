import { Navigate, Route, Routes } from 'react-router-dom';
import { DoctorDashboard } from './dashboard/DoctorDashboard.jsx';
import { DoctorPatients } from './DoctorPatients.jsx';
import { DoctorQueue } from './DoctorQueue.jsx';
import { EncounterConsole } from './encounter/EncounterConsole.jsx';

const DoctorRoutes = () => (
  <Routes>
    <Route path="dashboard" element={<DoctorDashboard />} />
    <Route path="queue" element={<DoctorQueue />} />
    <Route path="patients" element={<DoctorPatients />} />
    <Route path="encounter/:appointmentId" element={<EncounterConsole />} />
    <Route path="*" element={<Navigate to="/doctor/dashboard" replace />} />
  </Routes>
);

export default DoctorRoutes;
