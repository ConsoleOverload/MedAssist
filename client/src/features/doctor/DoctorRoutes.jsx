import { Navigate, Route, Routes } from 'react-router-dom';
import { DoctorDashboard } from './dashboard/DoctorDashboard.jsx';
import { DoctorPatients } from './DoctorPatients.jsx';
import { EncounterConsole } from './encounter/EncounterConsole.jsx';
import { LabResults } from './LabResults.jsx';

const DoctorRoutes = () => (
  <Routes>
    <Route path="dashboard" element={<DoctorDashboard />} />
    <Route path="results" element={<LabResults />} />
    <Route path="patients" element={<DoctorPatients />} />
    <Route path="encounter/:appointmentId" element={<EncounterConsole />} />
    <Route path="*" element={<Navigate to="/doctor/dashboard" replace />} />
  </Routes>
);

export default DoctorRoutes;
