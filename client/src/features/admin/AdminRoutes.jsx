import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminDashboard } from './AdminDashboard.jsx';
import { AuditLogsPage } from './AuditLogsPage.jsx';
import { ServicesConfig } from './ServicesConfig.jsx';
import { StaffManagement } from './StaffManagement.jsx';

const AdminRoutes = () => (
  <Routes>
    <Route path="dashboard" element={<AdminDashboard />} />
    <Route path="staff" element={<StaffManagement />} />
    <Route path="services" element={<ServicesConfig />} />
    <Route path="audit" element={<AuditLogsPage />} />
    <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
  </Routes>
);

export default AdminRoutes;
