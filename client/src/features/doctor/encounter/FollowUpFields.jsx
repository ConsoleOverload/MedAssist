import { ChoiceChips } from '../../../components/ui/ChoiceChips.jsx';
import { Input } from '../../../components/ui/Form.jsx';
import { formatDay, todayISO } from '../../../utils/format.js';

const inDays = (days) => {
  const date = new Date(`${todayISO()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const QUICK_CHOICES = [
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 91 },
];

/** When to see the patient again. Reception is reminded if nothing gets booked. */
export const FollowUpFields = ({ value, onChange, disabled }) => {
  if (disabled) {
    return (
      <p>
        {value.recommendedDate ? `By ${formatDay(value.recommendedDate)}` : 'No follow-up planned'}
        {value.instructions && `, for ${value.instructions}`}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <ChoiceChips
        label="Tap one, or leave empty if it is not needed"
        options={QUICK_CHOICES.map(({ label, days }) => ({ label, value: inDays(days) }))}
        value={value.recommendedDate}
        onChange={(recommendedDate) => onChange({ ...value, recommendedDate })}
      />
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <Input
          label="Or a date"
          type="date"
          min={todayISO()}
          value={value.recommendedDate}
          onChange={(event) => onChange({ ...value, recommendedDate: event.target.value })}
        />
        {(value.recommendedDate || value.instructions) && (
          <Input
            label="Reason (optional)"
            value={value.instructions}
            onChange={(event) => onChange({ ...value, instructions: event.target.value })}
          />
        )}
      </div>
    </div>
  );
};
