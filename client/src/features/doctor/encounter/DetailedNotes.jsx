import { Textarea } from '../../../components/ui/Form.jsx';

const FIELDS = [
  { name: 'subjective', label: 'History', placeholder: 'Onset, duration, severity, what helps or worsens it' },
  { name: 'objective', label: 'Examination findings' },
  { name: 'assessment', label: 'Clinical impression' },
  { name: 'plan', label: 'Treatment plan' },
];

/** The four SOAP notes, for visits that need more than a diagnosis and medicines. */
export const DetailedNotes = ({ soapNotes, onChange, disabled }) => (
  <div className="grid gap-4 md:grid-cols-2">
    {FIELDS.map(({ name, label, placeholder }) => (
      <Textarea
        key={name}
        label={label}
        placeholder={placeholder}
        disabled={disabled}
        value={soapNotes[name]}
        onChange={(event) => onChange({ soapNotes: { ...soapNotes, [name]: event.target.value } })}
      />
    ))}
  </div>
);
