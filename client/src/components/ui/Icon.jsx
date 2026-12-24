import clsx from 'clsx';
import { ICONS } from '../../constants/icons.js';

/** A Material Symbols Outlined icon. Decorative: always pair it with text or an aria-label. */
export const Icon = ({ name, className }) => {
  if (import.meta.env.DEV && !ICONS.includes(name)) console.error(`Add "${name}" to constants/icons.js`);
  return (
    <span aria-hidden="true" className={clsx('material-symbols-outlined', className)}>
      {name}
    </span>
  );
};
