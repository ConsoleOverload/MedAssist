import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROLE_HOME_PATHS } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { EmptyState, ErrorState, PageLoader, buttonClass } from '../ui/index.js';

/** Requires a signed-in user. The API enforces access on its own; this only guides navigation. */
export const RequireAuth = () => {
  const { user, loading, connectionError, retry } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (connectionError) return <ErrorState error={connectionError} onRetry={retry} />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
};

export const RequireRole = ({ roles }) => {
  const { user } = useAuth();
  if (roles.includes(user.role)) return <Outlet />;
  return (
    <EmptyState
      icon="lock"
      title="This page is not part of your workspace"
      description="Your account does not have access to it. If you need it, ask your clinic administrator."
      action={
        <Link to={ROLE_HOME_PATHS[user.role]} className={buttonClass()}>
          Go to my workspace
        </Link>
      }
    />
  );
};
