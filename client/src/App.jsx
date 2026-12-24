import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.jsx';
import { ErrorBoundary } from './components/layout/ErrorBoundary.jsx';
import { RequireAuth, RequireRole } from './components/layout/ProtectedRoute.jsx';
import { PageLoader } from './components/ui/Feedback.jsx';
import { AREA_ROLES, ROLE_HOME_PATHS } from './constants/roles.js';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { Login } from './features/auth/Login.jsx';

// Each workspace is downloaded only when someone with that role opens it.
const Register = lazy(() => import('./features/auth/Register.jsx'));
const AREAS = {
  '/admin': lazy(() => import('./features/admin/AdminRoutes.jsx')),
  '/doctor': lazy(() => import('./features/doctor/DoctorRoutes.jsx')),
  '/receptionist': lazy(() => import('./features/reception/ReceptionRoutes.jsx')),
  '/lab': lazy(() => import('./features/lab/LabRoutes.jsx')),
  '/patient': lazy(() => import('./features/patient/PatientRoutes.jsx')),
};

const RoleHome = () => {
  const { user } = useAuth();
  return <Navigate to={ROLE_HOME_PATHS[user.role]} replace />;
};

export const App = () => (
  <ErrorBoundary>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route element={<RequireAuth />}>
                  <Route element={<AppShell />}>
                    {Object.entries(AREAS).map(([path, Area]) => (
                      <Route key={path} element={<RequireRole role={AREA_ROLES[path]} />}>
                        <Route path={`${path}/*`} element={<Area />} />
                      </Route>
                    ))}
                    <Route path="*" element={<RoleHome />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </ErrorBoundary>
);
