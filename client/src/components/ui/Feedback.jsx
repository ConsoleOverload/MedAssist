import clsx from 'clsx';
import { Button } from './Button.jsx';
import { Icon } from './Icon.jsx';

const ALERTS = {
  danger: ['border-error bg-error-container text-on-error-container', 'warning'],
  attention: ['border-secondary bg-secondary-fixed text-on-secondary-fixed', 'info'],
  success: ['border-tertiary bg-tertiary-fixed/50 text-on-tertiary-fixed', 'check_circle'],
};

export const Alert = ({ tone = 'danger', icon, title, children, action, className }) => {
  const [style, defaultIcon] = ALERTS[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={clsx('flex items-start gap-2.5 rounded-lg border-l-4 px-3.5 py-2.5 text-sm', style, className)}
    >
      <Icon name={icon ?? defaultIcon} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
};

export const EmptyState = ({ icon = 'inbox', title, description, action }) => (
  <div className="flex flex-col items-center px-6 py-10 text-center">
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-primary">
      <Icon name={icon} className="!text-[24px]" />
    </span>
    <p className="font-semibold">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-on-surface-variant">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState = ({ error, onRetry }) => (
  <div role="alert" className="flex flex-col items-center px-6 py-10 text-center">
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-error-container text-error">
      <Icon name="cloud_off" className="!text-[24px]" />
    </span>
    <p className="font-semibold">This could not be loaded</p>
    <p className="mt-1 max-w-sm text-sm text-on-surface-variant">{error?.message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" icon="refresh" onClick={onRetry} className="mt-4">
        Try again
      </Button>
    )}
  </div>
);

export const Skeleton = ({ className = 'h-10', count = 1 }) => (
  <div aria-hidden="true" className="space-y-3">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className={clsx('w-full animate-pulse rounded-lg bg-surface-container', className)} />
    ))}
  </div>
);

export const PageLoader = () => (
  <div role="status" className="flex min-h-[50vh] items-center justify-center text-primary">
    <Icon name="progress_activity" className="animate-spin !text-[32px]" />
    <span className="sr-only">Loading</span>
  </div>
);

/**
 * Shows a skeleton, an error with a retry button, or the content, for one useApi() result.
 * If a background refresh fails, the last loaded content stays with a warning above it.
 */
export const AsyncContent = ({ request, skeleton = <Skeleton count={4} />, children }) => {
  if (request.loading) return skeleton;
  if (request.data === undefined) return <ErrorState error={request.error} onRetry={request.reload} />;
  return (
    <>
      {request.error && (
        <Alert tone="attention" icon="sync_problem" className="mb-4">
          This may be out of date. {request.error.message}
        </Alert>
      )}
      {children(request.data)}
    </>
  );
};
