import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROLE_HOME_PATHS, ROLE_INFO } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { buttonClass } from '../ui/Button.jsx';
import { EmptyState, ErrorState, PageLoader } from '../ui/Feedback.jsx';

/** Requires a signed-in user. The API enforces access on its own; this only guides navigation. */
export const RequireAuth = () => {
  const { user, loading, connectionError, retry } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (connectionError) return <ErrorState error={connectionError} onRetry={retry} />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
};

export const RequireRole = ({ role }) => {
  const { user } = useAuth();
  if (user.role === role) return <Outlet />;
  const mine = ROLE_INFO[user.role];
  return (
    <EmptyState
      icon="lock"
      title={`This page belongs to the ${ROLE_INFO[role].label.toLowerCase()} role`}
      description={`You are signed in as ${mine.label.toLowerCase()}, and your workspace is ${mine.workspace}.`}
      action={
        <Link to={ROLE_HOME_PATHS[user.role]} className={buttonClass()}>
          Go to {mine.workspace}
        </Link>
      }
    />
  );
};
