import clsx from 'clsx';
import { useId } from 'react';
import { Icon } from '../../components/ui/Icon.jsx';
import { ROLE_INFO, STAFF_ROLES } from '../../constants/roles.js';

/** Choosing a role by what the person will do, not just by its name. */
export const RolePicker = ({ value, onChange, error }) => {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">
        What will this person do? <span className="text-error">*</span>
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {STAFF_ROLES.map((role) => {
          const { label, icon, summary, limits } = ROLE_INFO[role];
          return (
            <label
              key={role}
              className={clsx(
                'flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors focus-within:ring-2 focus-within:ring-secondary',
                value === role
                  ? 'border-primary bg-surface-container-low'
                  : 'border-outline-variant hover:bg-surface-container-low'
              )}
            >
              <input
                type="radio"
                name={name}
                value={role}
                checked={value === role}
                onChange={() => onChange(role)}
                className="sr-only"
              />
              <Icon name={value === role ? 'check_circle' : icon} className="text-primary" />
              <span className="text-sm">
                <span className="block font-semibold">{label}</span>
                <span className="block">{summary}</span>
                <span className="mt-1 block text-xs text-on-surface-variant">{limits}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-error">{error}</p>}
    </fieldset>
  );
};
