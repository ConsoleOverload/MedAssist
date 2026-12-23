import { AllergyTags } from '../../../components/shared/PatientIdentity.jsx';
import { Button, Card, IconButton, Input, Textarea } from '../../../components/ui/index.js';
import { EMPTY_MEDICATION, MEDICATION_PRESETS } from '../../../constants/clinical.js';
import { formatDateTime } from '../../../utils/format.js';
import { SafetyNotice } from './SafetyNotice.jsx';

const FIELDS = [
  { name: 'name', label: 'Medicine', className: 'col-span-2' },
  { name: 'dosage', label: 'Dose', placeholder: 'e.g. 500 mg' },
  { name: 'frequency', label: 'How often', placeholder: 'e.g. Twice daily' },
  { name: 'duration', label: 'For how long', placeholder: 'e.g. 7 days' },
  { name: 'instructions', label: 'Instructions', placeholder: 'Optional' },
];

const isEmpty = (medicine) => !medicine.name.trim();

const Issued = ({ prescriptions }) => (
  <div className="mb-4 rounded-lg bg-surface-container-low p-3 text-sm">
    <p className="font-semibold">Already issued in this visit</p>
    <ul className="mt-1 space-y-1">
      {prescriptions.map((prescription) => (
        <li key={prescription._id}>
          <span className="data text-xs">{prescription.prescriptionNumber}</span>, {formatDateTime(prescription.createdAt)}
          <span className="block text-on-surface-variant">
            {prescription.medications.map((medicine) => `${medicine.name} ${medicine.dosage}`).join(', ')}
          </span>
        </li>
      ))}
    </ul>
  </div>
);

export const PrescriptionCard = ({
  patient,
  safetyCheck,
  issued,
  medications,
  onChange,
  advice,
  onAdviceChange,
  canIssue,
  isBusy,
  isIssuing,
  onIssue,
}) => {
  const update = (index, name, value) =>
    onChange(medications.map((medicine, position) => (position === index ? { ...medicine, [name]: value } : medicine)));

  const addPreset = (preset) => onChange([...medications.filter((medicine) => !isEmpty(medicine)), { ...preset }]);

  const remove = (index) => {
    const rest = medications.filter((_, position) => position !== index);
    onChange(rest.length > 0 ? rest : [{ ...EMPTY_MEDICATION }]);
  };

  return (
    <Card title="Prescription" icon="medication">
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-surface-container-high px-3 py-2">
        <span className="text-sm font-medium">Allergies</span>
        <AllergyTags allergies={patient.allergies} />
      </div>
      {issued.data?.items.length > 0 && <Issued prescriptions={issued.data.items} />}

      <p className="mb-1.5 text-sm font-medium">Common medicines</p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {MEDICATION_PRESETS.map((preset) => (
          <Button
            key={preset.name}
            variant="outline"
            size="sm"
            icon="add"
            disabled={medications.some((medicine) => medicine.name === preset.name)}
            onClick={() => addPreset(preset)}
          >
            {preset.name}
          </Button>
        ))}
      </div>

      <div className="space-y-3">
        {medications.map((medicine, index) => (
          <fieldset key={index} className="relative rounded-lg bg-surface-container-low p-3">
            <legend className="sr-only">Medicine {index + 1}</legend>
            <IconButton
              icon="delete"
              label={`Remove ${medicine.name || `medicine ${index + 1}`}`}
              className="absolute right-1 top-0.5"
              onClick={() => remove(index)}
            />
            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map(({ name, label, className, placeholder }) => (
                <Input
                  key={name}
                  label={label}
                  className={className}
                  placeholder={placeholder}
                  value={medicine[name]}
                  onChange={(event) => update(index, name, event.target.value)}
                />
              ))}
            </div>
          </fieldset>
        ))}
        <Button variant="ghost" size="sm" icon="add" onClick={() => onChange([...medications, { ...EMPTY_MEDICATION }])}>
          Add another medicine
        </Button>
        {safetyCheck && <SafetyNotice check={safetyCheck} />}
        <Textarea
          label="Advice for the patient"
          rows={2}
          value={advice}
          onChange={(event) => onAdviceChange(event.target.value)}
        />
        <Button className="w-full" variant="outline" icon="send" disabled={!canIssue || isBusy} isLoading={isIssuing} onClick={onIssue}>
          Issue prescription now
        </Button>
      </div>
    </Card>
  );
};
