import { Alert } from '../../../components/ui/Feedback.jsx';
import { Icon } from '../../../components/ui/Icon.jsx';

/**
 * Result of the prescribing check for one useApi() request. It only ever informs: nothing here
 * stops the doctor, and it says plainly what could not be checked.
 */
export const SafetyNotice = ({ check }) => {
  if (check.error) {
    return (
      <Alert tone="attention" icon="sync_problem">
        The safety check is not available right now. Please check allergies and interactions yourself.
      </Alert>
    );
  }
  if (!check.data) return null;

  const { warnings, notChecked, unknownAllergies, unknownCurrent } = check.data;
  const gaps = [
    notChecked.length > 0 && `Not checked, because the medicine is not in the list: ${notChecked.join(', ')}.`,
    unknownAllergies.length > 0 && `Recorded allergy not recognized: ${unknownAllergies.join(', ')}.`,
    unknownCurrent.length > 0 && `Current medicine not recognized: ${unknownCurrent.join(', ')}.`,
  ].filter(Boolean);

  return (
    <div className="space-y-2" aria-live="polite">
      {warnings.map(({ level, medicine, message }) => (
        <Alert key={`${medicine}-${message}`} tone={level === 'serious' ? 'danger' : 'attention'} title={medicine}>
          {message}
        </Alert>
      ))}
      {gaps.map((gap) => (
        <p key={gap} className="flex gap-2 text-sm font-medium">
          <Icon name="help" className="!text-[18px] text-secondary" />
          {gap}
        </p>
      ))}
      {warnings.length === 0 && notChecked.length === 0 && (
        <p className="flex gap-2 text-sm text-on-surface-variant">
          <Icon name="fact_check" className="!text-[18px]" />
          No conflict found in our list. It does not cover everything, so your judgement comes first.
        </p>
      )}
    </div>
  );
};
