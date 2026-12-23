import clsx from 'clsx';
import { Icon } from './Icon.jsx';

export const TONES = {
  neutral: 'bg-surface-container text-on-surface-variant',
  info: 'bg-secondary-fixed text-on-secondary-fixed',
  active: 'bg-primary text-on-primary',
  attention: 'bg-secondary-container text-on-secondary-fixed',
  success: 'bg-tertiary-fixed text-on-tertiary-fixed',
  danger: 'bg-error-container text-on-error-container',
};

export const Badge = ({ children, tone = 'neutral', icon, className }) => (
  <span
    className={clsx(
      'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
      TONES[tone],
      className
    )}
  >
    {icon && <Icon name={icon} className="!text-[14px]" />}
    {children}
  </span>
);

/** Shows a status from one of the maps in constants/status.js. */
export const StatusPill = ({ map, status, className }) => {
  const { label = status, tone, icon } = map[status] ?? {};
  return (
    <Badge tone={tone} icon={icon} className={className}>
      {label}
    </Badge>
  );
};
