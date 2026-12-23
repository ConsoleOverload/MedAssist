import { Input } from '../../../components/ui/index.js';
import { VITAL_FIELDS } from './vitalFields.js';

const bodyMassIndex = (weightKg, heightCm) => {
  const metres = Number(heightCm) / 100;
  return Number(weightKg) > 0 && metres > 0 ? (Number(weightKg) / metres ** 2).toFixed(1) : '';
};

export const VitalsForm = ({ vitals, onChange }) => {
  const update = (name, value) => {
    const next = { ...vitals, [name]: value };
    if (name === 'weightKg' || name === 'heightCm') next.bmi = bodyMassIndex(next.weightKg, next.heightCm);
    onChange(next);
  };

  return (
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
      {VITAL_FIELDS.map(({ name, label, step, readOnly }) => (
        <Input
          key={name}
          label={label}
          type={readOnly ? 'text' : 'number'}
          inputMode="decimal"
          min="0"
          step={step}
          disabled={readOnly}
          inputClassName="data"
          value={vitals[name]}
          onChange={(event) => update(name, event.target.value)}
        />
      ))}
    </div>
  );
};
