import { lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DoctorDashboard } from './dashboard/DoctorDashboard.jsx';
import { DoctorPatients } from './DoctorPatients.jsx';
import { LabResults } from './LabResults.jsx';

// The visit screen brings the medicine and diagnosis lists with it, so the dashboard shows first.
const loadVisitScreen = () => import('./encounter/EncounterConsole.jsx');
const EncounterConsole = lazy(loadVisitScreen);

const DoctorRoutes = () => {
  useEffect(() => {
    const timer = setTimeout(() => loadVisitScreen().catch(() => {}), 1500); // ready before it is needed
    return () => clearTimeout(timer);
  }, []);

  return (
    <Routes>
      <Route path="dashboard" element={<DoctorDashboard />} />
      <Route path="results" element={<LabResults />} />
      <Route path="patients" element={<DoctorPatients />} />
      <Route path="encounter/:appointmentId" element={<EncounterConsole />} />
      <Route path="*" element={<Navigate to="/doctor/dashboard" replace />} />
    </Routes>
  );
};

export default DoctorRoutes;
