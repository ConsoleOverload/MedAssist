import clsx from 'clsx';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { IconButton } from '../components/ui/Button.jsx';
import { Icon } from '../components/ui/Icon.jsx';

const ToastContext = createContext(null);
const SUCCESS_MS = 4000;
const ERROR_MS = 9000;

const Toast = ({ toast, onDismiss }) => {
  const isError = toast.tone === 'error';
  useEffect(() => {
    const timer = setTimeout(onDismiss, isError ? ERROR_MS : SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [isError, onDismiss]);

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={clsx(
        'flex items-start gap-2.5 rounded-lg py-2.5 pl-3.5 pr-1.5 text-sm font-medium shadow-modal',
        isError ? 'bg-error-container text-on-error-container' : 'bg-inverse-surface text-inverse-on-surface'
      )}
    >
      <Icon name={isError ? 'error' : 'check_circle'} className={isError ? 'text-error' : 'text-tertiary-fixed'} />
      <p className="flex-1 leading-5">{toast.message}</p>
      <IconButton icon="close" label="Dismiss" onClick={onDismiss} className="-my-1.5 !text-current hover:!bg-transparent" />
    </div>
  );
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const containerRef = useRef(null);

  const api = useMemo(() => {
    const show = (tone) => (message) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((previous) => [...previous.slice(-2), { id, tone, message }]);
    };
    return { success: show('success'), error: show('error') };
  }, []);

  const dismiss = useCallback((id) => setToasts((previous) => previous.filter((toast) => toast.id !== id)), []);

  // Dialogs sit in the browser's top layer; re-opening this popover puts new toasts above them.
  useEffect(() => {
    const container = containerRef.current;
    if (!container?.showPopover) return;
    if (container.matches(':popover-open')) container.hidePopover();
    if (toasts.length > 0) container.showPopover();
  }, [toasts]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        ref={containerRef}
        popover="manual"
        className="fixed inset-x-4 bottom-auto top-3 m-0 mx-auto w-auto max-w-md space-y-2 bg-transparent p-0"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
