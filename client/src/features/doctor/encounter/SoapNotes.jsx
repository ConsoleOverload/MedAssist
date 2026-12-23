import { Card, Input, Textarea } from '../../../components/ui/index.js';
import { DiagnosisPicker } from './DiagnosisPicker.jsx';
import { FollowUpFields } from './FollowUpFields.jsx';

const Step = ({ letter, title, children }) => (
  <section className="grid gap-3 border-t border-surface-container pt-5 first:border-0 first:pt-0 sm:grid-cols-[2.5rem_1fr]">
    <span
      aria-hidden="true"
      className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container text-base font-bold text-primary"
    >
      {letter}
    </span>
    <div className="min-w-0 space-y-3">
      <h3 className="pt-1.5 font-semibold leading-tight">{title}</h3>
      {children}
    </div>
  </section>
);

export const SoapNotes = ({ notes, onChange, disabled }) => {
  const { chiefComplaint, soapNotes, diagnoses } = notes;
  const field = (name) => ({
    disabled,
    value: soapNotes[name],
    onChange: (event) => onChange({ soapNotes: { ...soapNotes, [name]: event.target.value } }),
  });

  return (
    <Card title="Clinical notes" icon="clinical_notes">
      <div className="space-y-5">
        <Step letter="S" title="Subjective">
          <Input
            label="Chief complaint"
            required
            disabled={disabled}
            value={chiefComplaint}
            onChange={(event) => onChange({ chiefComplaint: event.target.value })}
          />
          <Textarea label="History" placeholder="Onset, duration, severity, what helps or worsens it" {...field('subjective')} />
        </Step>
        <Step letter="O" title="Objective">
          <Textarea label="Examination findings" {...field('objective')} />
        </Step>
        <Step letter="A" title="Assessment">
          <Textarea label="Clinical impression" rows={3} {...field('assessment')} />
          <DiagnosisPicker
            diagnoses={diagnoses}
            disabled={disabled}
            onChange={(next) => onChange({ diagnoses: next })}
          />
        </Step>
        <Step letter="P" title="Plan">
          <Textarea label="Treatment" {...field('plan')} />
          <FollowUpFields
            value={notes.followUpPlan}
            disabled={disabled}
            onChange={(followUpPlan) => onChange({ followUpPlan })}
          />
        </Step>
      </div>
    </Card>
  );
};
