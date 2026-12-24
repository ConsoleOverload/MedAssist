import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLES, ROLE_INFO } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { LOCALE } from '../../constants/clinic.js';
import { formatDateTime } from '../../utils/format.js';
import { PatientSearch } from '../shared/PatientSearch.jsx';
import { IconButton, buttonClass } from '../ui/Button.jsx';
import { EmptyState } from '../ui/Feedback.jsx';
import { Icon } from '../ui/Icon.jsx';
import { ChangePasswordDialog } from './ChangePasswordDialog.jsx';

const NOTIFICATION_ICONS = { lab: 'biotech', appointment: 'event', billing: 'receipt_long', clinical: 'medication' };

/** A button that opens a small panel, closed by Escape, clicking elsewhere, or choosing an item. */
const Popover = ({ trigger, children, className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointer = (event) => !ref.current.contains(event.target) && setIsOpen(false);
    const onKey = (event) => event.key === 'Escape' && setIsOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  return (
    <div ref={ref} className="relative">
      {trigger({ onClick: () => setIsOpen((value) => !value), 'aria-expanded': isOpen })}
      {isOpen && (
        <div
          className={clsx(
            'absolute right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-surface-container-high bg-surface-container-lowest shadow-modal',
            className
          )}
        >
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
};

const Notifications = () => {
  const { notifications, unreadCount, markRead } = useNotifications();
  const navigate = useNavigate();

  return (
    <Popover
      className="w-[min(24rem,calc(100vw-2rem))]"
      trigger={(props) => (
        <div className="relative">
          <IconButton
            icon="notifications"
            label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            {...props}
          />
          {unreadCount > 0 && (
            <span className="pointer-events-none absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[11px] font-semibold text-on-error">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </div>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between border-b border-surface-container px-4 py-2.5">
            <h2 className="font-semibold">Notifications</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                className="text-xs font-semibold text-secondary hover:underline"
                onClick={() => markRead('all')}
              >
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <EmptyState icon="notifications" title="You are all caught up" />
          ) : (
            <ul className="max-h-96 divide-y divide-surface-container overflow-y-auto">
              {notifications.map((item) => (
                <li key={item._id}>
                  <button
                    type="button"
                    className={clsx(
                      'flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-container-low',
                      !item.isRead && 'bg-surface-container-low'
                    )}
                    onClick={() => {
                      if (!item.isRead) markRead(item._id);
                      if (item.link) navigate(item.link);
                      close();
                    }}
                  >
                    <Icon name={NOTIFICATION_ICONS[item.type] ?? 'info'} className="mt-0.5 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className={clsx('block text-sm', !item.isRead && 'font-semibold')}>{item.title}</span>
                      <span className="block text-xs text-on-surface-variant">{item.message}</span>
                      <span className="mt-0.5 block text-xs text-outline">{formatDateTime(item.createdAt)}</span>
                    </span>
                    {!item.isRead && <span className="mt-1.5 h-2 w-2 rounded-full bg-secondary" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Popover>
  );
};

const AccountMenu = () => {
  const { user, logout } = useAuth();
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  return (
    <>
      <Popover
        className="w-72"
        trigger={(props) => (
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg p-1 pr-2 text-left hover:bg-surface-container"
            {...props}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary">
              <Icon name="person" />
            </span>
            <span className="hidden max-w-40 truncate text-sm font-semibold md:block">{user.name}</span>
            <Icon name="expand_more" className="hidden !text-[18px] text-outline md:block" />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="border-b border-surface-container px-4 py-3">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-xs text-on-surface-variant">{user.email}</p>
              <p className="mt-2 text-xs font-semibold">{ROLE_INFO[user.role].label}</p>
              <p className="text-xs text-on-surface-variant">{ROLE_INFO[user.role].summary}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                close();
                setIsChangingPassword(true);
              }}
              className="flex w-full items-center gap-2 border-b border-surface-container px-4 py-3 text-left text-sm font-semibold hover:bg-surface-container-low"
            >
              <Icon name="key" />
              Change password
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-error hover:bg-error-container/50"
            >
              <Icon name="logout" />
              Sign out
            </button>
          </>
        )}
      </Popover>
      {isChangingPassword && <ChangePasswordDialog onClose={() => setIsChangingPassword(false)} />}
    </>
  );
};

export const TopNav = ({ onOpenMenu }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isFrontDesk = user.role === ROLES.RECEPTIONIST;
  const canSearch = isFrontDesk || user.role === ROLES.DOCTOR;

  const openPatient = (patient) =>
    navigate(
      isFrontDesk
        ? `/receptionist/booking?patient=${patient._id}`
        : `/doctor/patients?patient=${patient._id}`
    );

  return (
    <header className="sticky top-0 z-30 border-b border-surface-container-high bg-surface-container-lowest">
      <div className="flex h-14 items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <IconButton icon="menu" label="Open menu" onClick={onOpenMenu} className="-ml-2 lg:hidden" />
        <div className="min-w-0 flex-1">{canSearch && <PatientSearch onSelect={openPatient} />}</div>
        <p className="hidden shrink-0 text-right text-xs leading-4 text-on-surface-variant lg:block">
          <span className="block font-semibold text-on-surface">{ROLE_INFO[user.role].workspace}</span>
          <span className="data">
            {new Date().toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })}
          </span>
        </p>
        {isFrontDesk && (
          <Link to="/receptionist/patients/new" className={buttonClass({ className: 'max-sm:px-2.5' })}>
            <Icon name="person_add" className="!text-[18px]" />
            <span className="max-sm:sr-only">Register patient</span>
          </Link>
        )}
        <Notifications />
        <AccountMenu />
      </div>
    </header>
  );
};
