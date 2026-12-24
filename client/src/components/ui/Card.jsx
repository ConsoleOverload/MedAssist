import clsx from 'clsx';
import { Icon } from './Icon.jsx';

export const Card = ({ title, subtitle, icon, action, children, flush = false, className }) => (
  <section
    className={clsx(
      'rounded-xl border border-surface-container-high bg-surface-container-lowest',
      className
    )}
  >
    {title && (
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container px-5 py-3">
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
