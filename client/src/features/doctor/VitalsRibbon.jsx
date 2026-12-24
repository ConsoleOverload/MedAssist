import clsx from 'clsx';
import { Icon } from '../../components/ui/Icon.jsx';
import { HYPOXIA_SPO2, describeVitals } from '../../constants/vitals.js';

const TILE = {
  danger: 'border-error bg-error-container text-on-error-container',
  attention: 'border-secondary bg-surface-container-lowest',
  success: 'border-surface-container-high bg-surface-container-lowest',
  neutral: 'border-surface-container-high bg-surface-container-lowest',
};

/** The five key readings. Anything abnormal is marked by color, icon and wording together. */
export const VitalsRibbon = ({ vitals, age }) => {
  const isHypoxic = vitals?.oxygenSaturation < HYPOXIA_SPO2;
  return (
    <div>
      {isHypoxic && (
        <p
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-lg bg-error px-3.5 py-2 text-sm font-semibold text-on-error"
        >
          <Icon name="warning" />
          Hypoxia: SpO2 {vitals.oxygenSaturation}% on room air
        </p>
      )}
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {describeVitals(vitals, age).map(({ key, label, value, unit, tone, note }) => (
          <div key={key} className={clsx('min-w-0 rounded-lg border px-2.5 py-2', TILE[tone])}>
            <dt className="text-xs">{label}</dt>
            <dd>
              <span className="data text-lg font-semibold">{value ?? '—'}</span>
              {value !== null && <span className="ml-1 inline-block text-xs">{unit}</span>}
              <span
                className={clsx(
                  'flex min-h-4 items-center gap-1 text-xs font-medium',
                  tone === 'attention' && 'text-secondary',
                  (tone === 'success' || tone === 'neutral') && 'text-on-surface-variant'
                )}
              >
                {(tone === 'danger' || tone === 'attention') && <Icon name="warning" className="!text-[14px]" />}
                {note}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
