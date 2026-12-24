import clsx from 'clsx';
import { useId, useState } from 'react';
import { Field } from '../ui/Form.jsx';
import { Icon } from '../ui/Icon.jsx';

/**
 * Type a few letters, then tap a suggestion. Whatever is typed can always be used as it is, so
 * the list can never block anyone.
 *
 * `options` are the suggestions for the current text: [{ key, title, detail, value }].
 * `onPick(value)` gets the chosen one, `onUseTyped(text)` the text itself. The text belongs to the
 * parent, so that it can tell when something was typed but never chosen.
 */
export const SuggestBox = ({ label, placeholder, text, onTextChange, options, onPick, onUseTyped, error, inputProps }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const listId = useId();

  const typed = text.trim();
  const isExact = options.some(({ title }) => title.toLowerCase() === typed.toLowerCase());
  const choices = [
    ...options.map((option) => ({ ...option, choose: () => onPick(option.value) })),
    ...(isExact ? [] : [{ key: 'typed', title: `Use "${typed}"`, detail: 'As you typed it', isTyped: true, choose: () => onUseTyped(typed) }]),
  ];
  const isShown = isOpen && typed.length > 0;

  const choose = (choice) => {
    choice.choose();
    onTextChange('');
    setHighlighted(0);
  };

  const onKeyDown = (event) => {
    if (!isShown) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlighted((index) => (index + step + choices.length) % choices.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(choices[highlighted] ?? choices[0]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    }
  };

  const reminder = !isOpen && typed ? 'Not added yet. Tap here and choose from the list.' : undefined;

  return (
    <Field label={label} error={error ?? reminder}>
      {(link) => (
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
          <input
            {...link}
            {...inputProps}
            type="text"
            role="combobox"
            aria-expanded={isShown}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={isShown ? `${listId}-${highlighted}` : undefined}
            autoComplete="off"
            placeholder={placeholder}
            className="field-control !pl-10"
            value={text}
            onChange={(event) => {
              onTextChange(event.target.value);
              setHighlighted(0);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onBlur={() => setIsOpen(false)}
            onKeyDown={onKeyDown}
          />
          {isShown && (
            <ul
              id={listId}
              role="listbox"
              aria-label={label}
              className="absolute inset-x-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-lg border border-surface-container-high bg-surface-container-lowest py-1 shadow-raised"
            >
              {choices.map((choice, index) => (
                <li
                  key={choice.key}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === highlighted}
                  className={clsx(
                    'cursor-pointer px-4 py-2.5',
                    index === highlighted && 'bg-surface-container',
                    choice.isTyped && index > 0 && 'border-t border-surface-container'
                  )}
                  onPointerMove={(event) => {
                    // Not when the list merely opens under a resting mouse: Enter would pick the wrong one.
                    if (event.movementX || event.movementY) setHighlighted(index);
                  }}
                  onMouseDown={(event) => {
                    event.preventDefault(); // keep focus so blur does not hide the list first
                    choose(choice);
                  }}
                >
                  <span className="block text-base font-semibold">{choice.title}</span>
                  {choice.detail && <span className="block text-sm text-on-surface-variant">{choice.detail}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Field>
  );
};
