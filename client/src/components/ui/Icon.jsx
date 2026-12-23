import clsx from 'clsx';

/** A Material Symbols Outlined icon. Decorative: always pair it with text or an aria-label. */
export const Icon = ({ name, className }) => (
  <span aria-hidden="true" className={clsx('material-symbols-outlined', className)}>
    {name}
  </span>
);
