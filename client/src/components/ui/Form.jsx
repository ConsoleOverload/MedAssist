import clsx from 'clsx';
import { useId } from 'react';
import { Icon } from './Icon.jsx';

/** Label, hint and error around any control; `children` receives the props that link them. */
export const Field = ({ label, hint, error, required, className, children }) => {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error || hint;
  return (
    <div className={clsx('min-w-0', className)}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium">
          {label}
          {required && <span className="text-error"> *</span>}
        </label>
      )}
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? messageId : undefined,
        'aria-required': required || undefined,
      })}
      {message && (
        <p id={messageId} className={clsx('mt-1 text-xs', error ? 'font-medium text-error' : 'text-on-surface-variant')}>
          {message}
        </p>
      )}
    </div>
  );
};

const controlClass = (error, className) => clsx('field-control', error && '!border-error', className);

export const Input = ({ label, hint, error, required, icon, className, inputClassName, ...props }) => (
  <Field {...{ label, hint, error, required, className }}>
    {(link) => (
      <div className="relative">
        {icon && (
          <Icon
            name={icon}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-[18px] text-outline"
          />
        )}
        <input {...link} className={controlClass(error, clsx(icon && '!pl-9', inputClassName))} {...props} />
      </div>
    )}
  </Field>
);

export const Textarea = ({ label, hint, error, required, className, rows = 4, ...props }) => (
  <Field {...{ label, hint, error, required, className }}>
    {(link) => <textarea {...link} rows={rows} className={controlClass(error)} {...props} />}
  </Field>
);

/** `placeholder` adds an empty first choice, so nothing is picked on the user's behalf. */
export const Select = ({ label, hint, error, required, className, options, placeholder, ...props }) => (
  <Field {...{ label, hint, error, required, className }}>
    {(link) => (
      <select {...link} className={controlClass(error)} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map(({ value, label: text }) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    )}
  </Field>
);

/** A titled group of fields, for breaking long forms into readable steps. */
export const FormSection = ({ title, description, children }) => (
  <fieldset className="grid gap-x-8 gap-y-4 border-t border-surface-container py-6 first:border-0 first:pt-0 lg:grid-cols-[14rem_1fr]">
    <div>
      <legend className="contents">
        <span className="font-semibold">{title}</span>
      </legend>
      {description && <p className="mt-1 text-sm text-on-surface-variant">{description}</p>}
    </div>
    <div className="grid gap-4 sm:grid-cols-6">{children}</div>
  </fieldset>
);
