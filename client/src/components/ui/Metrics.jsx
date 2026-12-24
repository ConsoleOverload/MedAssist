import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.jsx';

const Metric = ({ label, value, hint, tone, to, loading }) => {
  const content = (
    <>
      <dt className="flex items-center gap-1.5 text-xs text-on-surface-variant">
        {label}
        {tone === 'danger' && <Icon name="warning" className="!text-[14px] text-error" />}
      </dt>
      <dd>
        {loading ? (
          <span className="mt-1 block h-6 w-14 animate-pulse rounded bg-surface-container" />
        ) : (
          <span className={clsx('data block text-xl font-semibold leading-7', tone === 'danger' && 'text-error')}>
            {value ?? 0}
          </span>
        )}
        {hint && <span className="block text-xs text-on-surface-variant">{hint}</span>}
      </dd>
    </>
  );
  const cell = 'relative min-w-0 flex-1 basis-36 bg-surface-container-lowest px-4 py-3';
  if (!to) return <div className={cell}>{content}</div>;
  return (
    <div className={clsx(cell, 'transition-colors hover:bg-surface-container-low')}>
      {content}
      <Link to={to} aria-label={label} className="absolute inset-0" />
    </div>
  );
};

/**
 * Headline figures in one compact row, separated by hairlines. Wraps on narrow screens.
 * items: [{ label, value, hint?, tone?: 'danger', to? }]
 */
export const MetricStrip = ({ items, loading, className }) => (
  <dl
    className={clsx(
      'flex flex-wrap gap-px overflow-hidden rounded-xl border border-surface-container-high bg-surface-container-high',
      className
    )}
  >
    {items.map((item) => (
      <Metric key={item.label} loading={loading} {...item} />
    ))}
  </dl>
);
