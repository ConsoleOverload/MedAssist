import { Icon } from '../../../components/ui/index.js';

/** An optional part of the visit, closed until it is needed. `status` says what is inside. */
export const MoreSection = ({ icon, title, status, defaultOpen = false, children }) => (
  <details
    open={defaultOpen}
    className="group rounded-xl border border-surface-container-high bg-surface-container-lowest shadow-card"
  >
    <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
      <Icon name={icon} className="text-primary" />
      <span className="text-base font-semibold">{title}</span>
      <span className="ml-auto text-sm text-on-surface-variant">{status}</span>
      <Icon name="expand_more" className="transition-transform group-open:rotate-180" />
    </summary>
    <div className="border-t border-surface-container p-5">{children}</div>
  </details>
);
