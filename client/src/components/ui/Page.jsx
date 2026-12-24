import clsx from 'clsx';
import { useEffect } from 'react';

/** Standard page heading. Also sets the browser tab title. */
export const PageHeader = ({ title, description, actions }) => {
  useEffect(() => {
    document.title = `${title} · MedAssist`;
  }, [title]);

  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-on-surface-variant">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};

/** A row of filters where exactly one is active. options: [{ value, label, count? }] */
export const FilterTabs = ({ label, options, value, onChange }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-lg bg-surface-container p-1">
    {options.map((option) => {
      const isActive = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={isActive}
          onClick={() => onChange(option.value)}
          className={clsx(
            'rounded px-3 py-1.5 text-xs font-semibold transition-colors',
            isActive
              ? 'bg-surface-container-lowest text-primary ring-1 ring-surface-container-highest'
              : 'text-on-surface-variant hover:text-on-surface'
          )}
        >
          {option.label}
          {option.count !== undefined && <span className="ml-1.5 tabular-nums opacity-80">{option.count}</span>}
        </button>
      );
    })}
  </div>
);
