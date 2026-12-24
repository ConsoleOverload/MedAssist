import { formatDay, fullName } from '../../utils/format.js';
import { Button } from '../ui/Button.jsx';
import { Field } from '../ui/Form.jsx';
import { PatientSearch } from './PatientSearch.jsx';

/** Form field for choosing one patient. Never preselects anyone, to avoid acting on the wrong chart. */
export const PatientPicker = ({ label = 'Patient', value, onChange, error, className }) => (
  <Field label={label} error={error} required className={className}>
    {(link) =>
      value ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-secondary bg-surface-container-low px-3 py-1.5">
          <p className="min-w-0 text-sm">
            <span className="font-semibold">{fullName(value)}</span>{' '}
            <span className="data text-xs text-on-surface-variant">{value.mrn}</span>
            <span className="block text-xs text-on-surface-variant">Born {formatDay(value.dateOfBirth)}</span>
          </p>
          <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
            Change
          </Button>
        </div>
      ) : (
        <PatientSearch id={link.id} hasShortcut={false} onSelect={onChange} invalid={Boolean(error)} />
      )
    }
  </Field>
);
