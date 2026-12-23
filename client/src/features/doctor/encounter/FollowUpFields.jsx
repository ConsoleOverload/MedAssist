import { Button, Input } from '../../../components/ui/index.js';
import { todayISO } from '../../../utils/format.js';

const QUICK_CHOICES = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 91 },
];

const inDays = (days) => {
  const date = new Date(`${todayISO()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** When to see the patient again. Reception is reminded if nothing gets booked. */
export const FollowUpFields = ({ value, onChange, disabled }) => (
  <div>
    <p className="mb-1.5 text-sm font-medium">See the patient again</p>
    {!disabled && (
      <div className="mb-3 flex flex-wrap gap-1.5">
        {QUICK_CHOICES.map(({ label, days }) => (
          <Button
            key={days}
            size="sm"
            variant={value.recommendedDate === inDays(days) ? 'primary' : 'outline'}
            onClick={() => onChange({ ...value, recommendedDate: inDays(days) })}
          >
            {label}
          </Button>
        ))}
        {value.recommendedDate && (
          <Button size="sm" variant="ghost" onClick={() => onChange({ ...value, recommendedDate: '' })}>
            Clear
          </Button>
        )}
      </div>
    )}
    <div className="grid gap-3 sm:grid-cols-[11rem_1fr]">
      <Input
        label="By"
        type="date"
        min={todayISO()}
        disabled={disabled}
        value={value.recommendedDate}
        onChange={(event) => onChange({ ...value, recommendedDate: event.target.value })}
      />
      <Input
        label="Reason"
        disabled={disabled}
        value={value.instructions}
        onChange={(event) => onChange({ ...value, instructions: event.target.value })}
      />
    </div>
  </div>
);
