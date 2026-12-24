import clsx from 'clsx';

const SEGMENTS = [
  { key: 'completed', label: 'Done', color: 'bg-tertiary' },
  { key: 'inRoom', label: 'In room', color: 'bg-secondary' },
  { key: 'waiting', label: 'Waiting', color: 'bg-secondary-container' },
  { key: 'booked', label: 'Not arrived', color: 'bg-surface-dim' },
];

/** Today's visits as one proportional bar with a labelled count for each part. */
export const CaseloadBar = ({ counts }) => {
  const total = SEGMENTS.reduce((sum, { key }) => sum + counts[key], 0);
  return (
    <section aria-label="Today's caseload" className="rounded-xl border border-surface-container-high bg-surface-container-lowest px-5 py-3">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <p>
          <span className="data text-2xl font-semibold">{total}</span>
          <span className="ml-2 text-sm text-on-surface-variant">{total === 1 ? 'visit' : 'visits'} today</span>
        </p>
        <div className="min-w-56 flex-1">
          <div className="flex h-2 gap-0.5 overflow-hidden rounded bg-surface-container" aria-hidden="true">
            {SEGMENTS.map(
              ({ key, color }) => counts[key] > 0 && <span key={key} className={color} style={{ flexGrow: counts[key] }} />
            )}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {SEGMENTS.map(({ key, label, color }) => (
              <li key={key} className="flex items-center gap-1.5">
                <span className={clsx('h-2.5 w-2.5 rounded-[2px]', color)} />
                <span className="data font-semibold">{counts[key]}</span>
                <span className="text-on-surface-variant">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
