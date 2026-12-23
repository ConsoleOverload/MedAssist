import clsx from 'clsx';
import { Icon } from './Icon.jsx';

export const Card = ({ title, subtitle, icon, action, children, flush = false, className }) => (
  <section
    className={clsx(
      'rounded-xl border border-surface-container-high bg-surface-container-lowest shadow-card',
      className
    )}
  >
    {title && (
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && <Icon name={icon} className="text-primary" />}
          <div className="min-w-0">
            <h2 className="text-base font-semibold leading-snug">{title}</h2>
            {subtitle && <p className="text-xs text-on-surface-variant">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
    )}
    <div className={clsx(!flush && 'p-5')}>{children}</div>
  </section>
);

/** One headline number. Pass `to` styling by wrapping it in a Link. */
export const StatCard = ({ label, value, hint, icon, tone = 'default', loading }) => (
  <div
    className={clsx(
      'flex h-full items-start justify-between gap-3 rounded-xl border bg-surface-container-lowest p-4 shadow-card',
      tone === 'danger' ? 'border-error/40' : 'border-surface-container-high'
    )}
  >
    <div className="min-w-0">
      <p className="text-xs font-medium text-on-surface-variant">{label}</p>
      {loading ? (
        <div className="mt-2 h-7 w-16 animate-pulse rounded bg-surface-container" />
      ) : (
        <p className={clsx('mt-1 text-2xl font-bold tabular-nums', tone === 'danger' ? 'text-error' : 'text-primary')}>
          {value ?? 0}
        </p>
      )}
      {hint && <p className="mt-0.5 text-xs text-on-surface-variant">{hint}</p>}
    </div>
    {icon && (
      <span
        className={clsx(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          tone === 'danger' ? 'bg-error-container text-error' : 'bg-surface-container text-primary'
        )}
      >
        <Icon name={icon} />
      </span>
    )}
  </div>
);
