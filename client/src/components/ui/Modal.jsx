import clsx from 'clsx';
import { useEffect, useId, useRef } from 'react';
import { Button, IconButton } from './Button.jsx';

const SIZES = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' };

/**
 * A dialog built on the native <dialog>, which handles focus and keeps the page behind it inert.
 * Render it only while open. `side="right"` makes it a full-height drawer.
 * Clicking outside does not close it, so half-filled forms are not lost. Pass `onClose={null}` for a
 * dialog that must be answered, and `isOpaque` to hide the page behind it completely.
 */
export const Modal = ({ title, subtitle, children, footer, onClose, size = 'md', side, isOpaque }) => {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('[data-autofocus]')?.focus(); // otherwise the browser picks the first control
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // Escape: let React decide when to unmount
        onClose?.();
      }}
      className={clsx(
        'w-full bg-surface-container-lowest p-0 text-left text-on-surface shadow-modal',
        isOpaque && 'opaque-backdrop',
        side === 'right'
          ? 'my-0 ml-auto mr-0 h-dvh max-h-none max-w-lg'
          : ['m-auto max-h-[92dvh] rounded-xl', SIZES[size]]
      )}
    >
      <div className={clsx('flex flex-col', side === 'right' ? 'h-full' : 'max-h-[92dvh]')}>
        <header className="flex items-start justify-between gap-4 border-b border-surface-container px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold leading-tight">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-on-surface-variant">{subtitle}</p>}
          </div>
          {onClose && <IconButton icon="close" label="Close" onClick={onClose} className="-mr-2 -mt-1" />}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-surface-container px-5 py-3">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
};

/**
 * Asks before anything that is hard to undo. `children` should say what will happen. When neither
 * choice is harmless, pass `onClose={null}` with `onCancel`, so Escape cannot pick one by accident.
 */
export const ConfirmDialog = ({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Go back',
  onConfirm,
  onClose,
  onCancel = onClose,
  tone = 'primary',
  isLoading,
  disabled,
}) => (
  <Modal
    title={title}
    size="sm"
    onClose={onClose}
    footer={
      <>
        <Button variant="outline" onClick={onCancel} disabled={isLoading}>
          {cancelLabel}
        </Button>
        <Button variant={tone} onClick={onConfirm} isLoading={isLoading} disabled={disabled}>
          {confirmLabel}
        </Button>
      </>
    }
  >
    <div className="space-y-3 text-sm text-on-surface-variant">{children}</div>
  </Modal>
);
