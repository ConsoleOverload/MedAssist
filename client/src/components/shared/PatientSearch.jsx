import clsx from 'clsx';
import { useEffect, useId, useRef, useState } from 'react';
import { patientApi } from '../../api/endpoints.js';
import { useApi } from '../../hooks/useApi.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { ageAndSex, formatDay, fullName } from '../../utils/format.js';
import { Icon } from '../ui/Icon.jsx';

const MIN_LENGTH = 2;

/** Finds any patient by name, MRN or phone. Arrow keys and Enter work; / or Ctrl+K focuses it. */
export const PatientSearch = ({ onSelect, id, hasShortcut = true, autoFocus = false, invalid = false }) => {
  const [text, setText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef(null);
  const listId = useId();

  const term = useDebounce(text.trim(), 250);
  const isSearching = term.length >= MIN_LENGTH;
  const { data, loading, error } = useApi(isSearching ? ['patient-search', term] : null, (options) =>
    patientApi.list({ search: term, limit: 8 }, options)
  );
  const results = data?.items ?? [];

  useEffect(() => {
    if (!hasShortcut) return undefined;
    const onKey = (event) => {
      const isTyping = event.target.closest?.('input, textarea, select, dialog, [contenteditable]');
      const isSlash = event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (isSlash || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
        event.preventDefault();
        inputRef.current.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hasShortcut]);

  const choose = (patient) => {
    setText('');
    setIsOpen(false);
    onSelect(patient);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlighted((index) => (results.length ? (index + step + results.length) % results.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault(); // never submit the surrounding form from the search box
      if (isOpen && results[highlighted]) choose(results[highlighted]);
    } else if (event.key === 'Escape' && isOpen) {
      event.stopPropagation();
      event.preventDefault();
      setIsOpen(false);
    }
  };

  const message = loading ? 'Searching…' : error ? error.message : 'No patient matches that search.';

  return (
    <div className="relative max-w-lg">
      <Icon
        name="search"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-[18px] text-outline"
      />
      <input
        ref={inputRef}
        id={id}
        type="search"
        role="combobox"
        aria-label={id ? undefined : 'Find a patient'}
        aria-expanded={isOpen && isSearching}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        aria-activedescendant={isOpen && results[highlighted] ? `${listId}-${highlighted}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={hasShortcut ? 'Name, MRN or phone  ( / )' : 'Name, MRN or phone'}
        className={clsx('field-control !pl-9', invalid && '!border-error')}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setHighlighted(0);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={onKeyDown}
      />
      {isOpen && isSearching && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Patients"
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-80 overflow-y-auto rounded-lg border border-surface-container-high bg-surface-container-lowest py-1 shadow-raised"
        >
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-on-surface-variant">{message}</li>
          ) : (
            results.map((patient, index) => (
              <li
                key={patient._id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === highlighted}
                className={clsx('cursor-pointer px-4 py-2', index === highlighted && 'bg-surface-container')}
                onPointerMove={(event) => {
                  // Not when the list merely opens under a resting mouse: Enter would pick the wrong one.
                  if (event.movementX || event.movementY) setHighlighted(index);
                }}
                onMouseDown={(event) => {
                  event.preventDefault(); // keep focus so blur does not hide the list first
                  choose(patient);
                }}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{fullName(patient)}</span>
                  <span className="data text-xs text-on-surface-variant">{patient.mrn}</span>
                </span>
                <span className="text-xs text-on-surface-variant">
                  {ageAndSex(patient)}, born {formatDay(patient.dateOfBirth)}, {patient.phone}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};
