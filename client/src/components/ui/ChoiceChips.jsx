import clsx from 'clsx';
import { useId, useState } from 'react';
import { Icon } from './Icon.jsx';

const chipClass = (isChosen) =>
  clsx(
    'inline-flex min-h-11 flex-col items-center justify-center rounded-lg border px-3.5 py-1.5 text-base font-semibold leading-tight transition-colors',
    isChosen
      ? 'border-primary bg-primary text-on-primary'
      : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
  );

/**
 * One answer picked with one tap, instead of typing it. "Other" opens a text box, so any answer
 * is still possible. Tapping the chosen one again clears it. options: [{ label, value, hint? }]
 */
export const ChoiceChips = ({ label, options, value, onChange, otherPlaceholder, error }) => {
  const labelId = useId();
  const isListed = options.some((option) => option.value === value);
  const [isTyping, setIsTyping] = useState(false);
  const showsText = Boolean(otherPlaceholder) && (isTyping || (Boolean(value) && !isListed) || options.length === 0);

  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1.5 text-sm font-medium">
        {label}
        {error && <span className="ml-2 font-semibold text-error">{error}</span>}
      </p>
      <div className="flex flex-wrap items-stretch gap-2">
        {options.map((option) => {
          const isChosen = !showsText && option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isChosen}
              className={chipClass(isChosen)}
              onClick={() => {
                setIsTyping(false);
                onChange(isChosen ? '' : option.value);
              }}
            >
              {option.label}
              {option.hint && <span className="text-xs font-medium opacity-90">{option.hint}</span>}
            </button>
          );
        })}
        {otherPlaceholder && !showsText && (
          <button
            type="button"
            className={chipClass(false)}
            onClick={() => {
              setIsTyping(true);
              onChange('');
            }}
          >
            <span className="inline-flex items-center gap-1">
              <Icon name="edit" className="!text-[18px]" />
              Other
            </span>
          </button>
        )}
        {showsText && (
          <input
            type="text"
            aria-labelledby={labelId}
            autoFocus={isTyping}
            placeholder={otherPlaceholder}
            className="field-control !w-56"
            value={value}
            onChange={(event) => {
              setIsTyping(true);
              onChange(event.target.value);
            }}
          />
        )}
      </div>
    </div>
  );
};
