import { useEffect, useRef } from 'react';
import { Button, IconButton } from '../../../components/ui/Button.jsx';
import { ChoiceChips } from '../../../components/ui/ChoiceChips.jsx';
import { Input } from '../../../components/ui/Form.jsx';
import { Icon } from '../../../components/ui/Icon.jsx';
import { DURATIONS, FOOD_TIMINGS, TIMINGS } from '../../../constants/medicines.js';
import { joinInstructions, splitInstructions, strengthsOf } from '../../../utils/clinicalSearch.js';
import { missingFrom } from './medicineRows.js';

/** One medicine: a single line once it is complete, and taps for dose, timing and days until then. */
export const MedicineItem = ({ medicine, isOpen, showMissing, onOpen, onClose, onChange, onRemove }) => {
  const ref = useRef(null);
  const missing = missingFrom(medicine);
  const { name, dosage, frequency, duration, instructions } = medicine;
  const { food, note } = splitInstructions(instructions);
  const remove = <IconButton icon="delete" label={`Remove ${name}`} className="!h-11 !w-11" onClick={onRemove} />;

  // Lets "Finish visit" bring the doctor to the first medicine that is not complete.
  const target = missing.length > 0 ? { 'data-visit': 'unfinished', tabIndex: -1 } : {};
  const errorFor = (value) => (showMissing && !value.trim() ? 'Choose one' : undefined);

  useEffect(() => {
    if (isOpen) ref.current.scrollIntoView({ block: 'nearest' });
  }, [isOpen]);

  if (!isOpen) {
    return (
      <li {...target} className="flex items-center gap-2 rounded-lg border border-surface-container-high bg-surface-container-low py-2 pl-4 pr-2">
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">
            {name} {dosage}
          </p>
          {missing.length > 0 ? (
            <p className="flex items-center gap-1 text-sm font-semibold text-error">
              <Icon name="warning" className="!text-[18px]" />
              Still needs: {missing.join(', ')}
            </p>
          ) : (
            <p className="text-sm">{[frequency, duration, instructions].filter(Boolean).join(', ')}</p>
          )}
        </div>
        <Button variant="outline" size="lg" aria-label={`Change ${name}`} onClick={onOpen}>
          {missing.length > 0 ? 'Complete' : 'Change'}
        </Button>
        {remove}
      </li>
    );
  }

  const set = (field) => (value) => onChange({ [field]: value });
  const strengths = strengthsOf(name).map((strength) => ({ label: strength, value: strength }));

  return (
    <li ref={ref} {...target} className="scroll-mb-28 scroll-mt-56 space-y-4 rounded-lg border-2 border-primary bg-surface-container-lowest p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold">{name}</p>
        {remove}
      </div>
      <ChoiceChips
        label="Dose"
        options={strengths}
        value={dosage}
        onChange={set('dosage')}
        otherPlaceholder="e.g. 500 mg"
        error={errorFor(dosage)}
      />
      <ChoiceChips
        label="How often (morning-afternoon-night)"
        options={TIMINGS}
        value={frequency}
        onChange={set('frequency')}
        otherPlaceholder="e.g. Every 6 hours"
        error={errorFor(frequency)}
      />
      <ChoiceChips
        label="For how long"
        options={DURATIONS}
        value={duration}
        onChange={set('duration')}
        otherPlaceholder="e.g. 2 weeks"
        error={errorFor(duration)}
      />
      <ChoiceChips
        label="Food (optional)"
        options={FOOD_TIMINGS}
        value={food}
        onChange={(next) => onChange({ instructions: joinInstructions({ food: next, note }) })}
      />
      <div className="flex flex-wrap items-end gap-3">
        <Input
          label="Note (optional)"
          className="min-w-48 flex-1"
          value={note}
          onChange={(event) => onChange({ instructions: joinInstructions({ food, note: event.target.value }) })}
        />
        <Button size="lg" icon="check" disabled={missing.length > 0} onClick={onClose}>
          Done
        </Button>
      </div>
    </li>
  );
};
