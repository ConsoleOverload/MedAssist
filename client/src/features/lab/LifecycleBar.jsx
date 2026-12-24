import clsx from 'clsx';
import { LAB_STAGES, LAB_STATUS } from '../../constants/status.js';

const COUNT_KEYS = {
  ordered: 'ordered',
  sample_collected: 'sampleCollected',
  processing: 'processing',
  completed_pending_verification: 'pendingVerification',
  verified: 'verified',
  released: 'releasedToday',
};

/** The six stages of a lab test in working order, with live counts. Tapping one filters the queue. */
export const LifecycleBar = ({ counts, value, onChange }) => (
  <ol
    aria-label="Lab stages"
    className="mb-4 flex flex-wrap gap-px overflow-hidden rounded-xl border border-surface-container-high bg-surface-container-high"
  >
    {LAB_STAGES.map((stage, index) => {
      const isActive = stage === value;
      return (
        <li key={stage} className="flex-1 basis-32">
          <button
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(isActive ? '' : stage)}
            className={clsx(
              'flex h-full w-full flex-col px-4 py-2.5 text-left transition-colors focus-visible:ring-inset',
              isActive ? 'bg-primary text-on-primary' : 'bg-surface-container-lowest hover:bg-surface-container-low'
            )}
          >
            <span className={clsx('text-xs', !isActive && 'text-on-surface-variant')}>
              <span className="data mr-1.5">{index + 1}</span>
              {LAB_STATUS[stage].label}
            </span>
            <span className="data text-xl font-semibold leading-7">
              {counts?.[COUNT_KEYS[stage]] ?? '—'}
              {stage === 'released' && <span className="ml-1.5 font-sans text-xs font-normal">today</span>}
            </span>
          </button>
        </li>
      );
    })}
  </ol>
);
