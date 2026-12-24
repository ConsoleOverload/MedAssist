import clsx from 'clsx';
import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from '../ui/Feedback.jsx';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { Sidebar } from './Sidebar.jsx';
import { SignInAgainDialog } from './SignInAgainDialog.jsx';
import { TopNav } from './TopNav.jsx';

export const AppShell = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const { hasExpired } = useAuth();

  useEffect(() => {
    setIsMobileOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Skip to content
      </a>
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapsed={() => setIsCollapsed((value) => !value)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />
      <div className={clsx('transition-[padding] duration-200', isCollapsed ? 'lg:pl-16' : 'lg:pl-60')}>
        <TopNav onOpenMenu={() => setIsMobileOpen(true)} />
        <main id="main" className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {hasExpired && <SignInAgainDialog />}
    </>
  );
};
