import clsx from 'clsx';
import { Icon } from './Icon.jsx';

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-container',
  outline: 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low',
  tonal: 'bg-surface-container text-primary hover:bg-surface-container-high',
  ghost: 'text-primary hover:bg-surface-container',
  success: 'bg-tertiary text-on-tertiary hover:bg-tertiary-container',
  danger: 'bg-error text-on-error hover:bg-on-error-container',
};

const SIZES = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-9 gap-2 px-4 text-sm',
  lg: 'h-11 gap-2 px-5 text-base',
};

/** Styling only, for links that should look like buttons. */
export const buttonClass = ({ variant = 'primary', size = 'md', className } = {}) =>
  clsx(
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg font-semibold transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className
  );

export const Button = ({
  children,
  variant,
  size,
  icon,
  isLoading = false,
  disabled = false,
  type = 'button',
  className,
  ...props
}) => (
  <button
    type={type}
    className={buttonClass({ variant, size, className })}
    disabled={disabled || isLoading}
    aria-busy={isLoading || undefined}
    {...props}
  >
    {isLoading ? <Icon name="progress_activity" className="animate-spin !text-[18px]" /> : null}
    {!isLoading && icon ? <Icon name={icon} className="!text-[18px]" /> : null}
    {children}
  </button>
);

/** Icon-only button. `label` is required because it is all a screen reader has. */
export const IconButton = ({ icon, label, className, ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={clsx(
      'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors',
      'hover:bg-surface-container hover:text-on-surface disabled:opacity-50',
      className
    )}
    {...props}
  >
    <Icon name={icon} />
  </button>
);
