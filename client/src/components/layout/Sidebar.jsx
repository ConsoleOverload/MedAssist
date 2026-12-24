import clsx from 'clsx';
import { Suspense, lazy } from 'react';
import { NavLink } from 'react-router-dom';
import { NAVIGATION } from '../../constants/navigation.js';
import { ROLE_INFO } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Icon } from '../ui/Icon.jsx';

// Demo accounts exist only in development; production builds leave this code out entirely.
const RoleSwitcher = import.meta.env.DEV ? lazy(() => import('../../features/auth/RoleSwitcher.jsx')) : null;

const linkClass = ({ isActive }) =>
  clsx(
    'flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
    isActive
      ? 'bg-primary-container text-on-primary'
      : 'text-inverse-on-surface/80 hover:bg-surface-container-lowest/10 hover:text-inverse-on-surface'
  );

export const Sidebar = ({ isCollapsed, onToggleCollapsed, isMobileOpen, onCloseMobile }) => {
  const { user } = useAuth();
  const { label, workspace, icon } = ROLE_INFO[user.role];
  // On phones the sidebar always opens full width, whatever the desktop setting.
  const hideWhenCollapsed = isCollapsed && 'lg:hidden';

  return (
    <>
      {isMobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-on-background/50 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-inverse-surface text-inverse-on-surface transition-[width,transform] duration-200',
          isCollapsed && 'lg:w-16',
          isMobileOpen ? 'translate-x-0' : 'invisible -translate-x-full lg:visible lg:translate-x-0'
        )}
      >
        <div className="flex h-14 shrink-0 items-center gap-3 px-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-container">
            <Icon name="local_hospital" />
          </span>
          <div className={clsx('min-w-0', hideWhenCollapsed)}>
            <p className="text-base font-semibold leading-tight tracking-tight">MedAssist</p>
          </div>
        </div>

        <div className="mx-3 mb-2 flex items-center gap-3 rounded-lg bg-surface-container-lowest/10 px-3 py-2.5">
          <Icon name={icon} />
          <div className={clsx('min-w-0', isCollapsed && 'lg:sr-only')}>
            <p className="font-semibold leading-tight">{workspace}</p>
            <p className="text-xs text-inverse-on-surface/70">Signed in as {label.toLowerCase()}</p>
          </div>
        </div>

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-0.5">
            {NAVIGATION[user.role].map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={linkClass} title={isCollapsed ? item.label : undefined}>
                  <Icon name={item.icon} />
                  <span className={clsx('truncate', isCollapsed && 'lg:sr-only')}>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="shrink-0 space-y-2 border-t border-inverse-on-surface/15 p-3">
          {RoleSwitcher && (
            <div className={clsx(hideWhenCollapsed)}>
              <Suspense fallback={null}>
                <RoleSwitcher />
              </Suspense>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="hidden h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-inverse-on-surface/80 hover:bg-surface-container-lowest/10 lg:flex"
          >
            <Icon name={isCollapsed ? 'left_panel_open' : 'left_panel_close'} />
            <span className={clsx(isCollapsed && 'sr-only')}>{isCollapsed ? 'Expand menu' : 'Collapse menu'}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
