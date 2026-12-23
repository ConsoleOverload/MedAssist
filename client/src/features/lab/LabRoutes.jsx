import { Navigate, Route, Routes } from 'react-router-dom';
import { LabWorkQueue } from './LabWorkQueue.jsx';

const LabRoutes = () => (
  <Routes>
    <Route path="queue" element={<LabWorkQueue />} />
    <Route path="*" element={<Navigate to="/lab/queue" replace />} />
  </Routes>
);

export default LabRoutes;
