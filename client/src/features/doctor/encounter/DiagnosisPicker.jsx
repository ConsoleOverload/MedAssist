import { useId, useState } from 'react';
import { Badge, Button, IconButton, Input } from '../../../components/ui/index.js';
import { COMMON_DIAGNOSES } from '../../../constants/clinical.js';

/** ICD-10 diagnoses. Common codes fill in their description; any other code can be typed in. */
export const DiagnosisPicker = ({ diagnoses, onChange, disabled }) => {
  const listId = useId();
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');

  const isDuplicate = diagnoses.some((item) => item.code === code.trim());
  const canAdd = code.trim() && description.trim() && !isDuplicate;

  const changeCode = (value) => {
    const next = value.toUpperCase();
    setCode(next);
    const known = COMMON_DIAGNOSES.find((item) => item.code === next.trim());
    if (known) setDescription(known.description);
  };

  const add = () => {
    onChange([
      ...diagnoses,
      {
        code: code.trim(),
        description: description.trim(),
        type: diagnoses.length === 0 ? 'primary' : 'secondary',
        status: 'active',
      },
    ]);
    setCode('');
    setDescription('');
  };

  const remove = (index) =>
    onChange(
      diagnoses
        .filter((_, position) => position !== index)
        .map((item, position) => ({ ...item, type: position === 0 ? 'primary' : 'secondary' }))
    );

  const addOnEnter = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (canAdd) add();
  };

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">Diagnoses (ICD-10)</p>
      {diagnoses.length > 0 ? (
        <ul className="mb-3 divide-y divide-surface-container rounded-lg border border-surface-container-high">
          {diagnoses.map((diagnosis, index) => (
            <li key={diagnosis.code} className="flex items-center gap-3 px-3 py-1.5">
              <span className="data w-16 shrink-0 text-sm font-semibold text-primary">{diagnosis.code}</span>
              <span className="min-w-0 flex-1 text-sm">{diagnosis.description}</span>
              {diagnosis.type === 'primary' && <Badge tone="info">Primary</Badge>}
              {!disabled && (
                <IconButton icon="close" label={`Remove ${diagnosis.description}`} onClick={() => remove(index)} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        disabled && <p className="text-sm text-on-surface-variant">None recorded</p>
      )}
      {!disabled && (
        <div className="grid items-start gap-3 sm:grid-cols-[9rem_1fr_auto]">
          <Input
            label="Code"
            list={listId}
            placeholder="e.g. J45.909"
            inputClassName="data"
            value={code}
            error={isDuplicate ? 'Already added' : undefined}
            onChange={(event) => changeCode(event.target.value)}
            onKeyDown={addOnEnter}
          />
          <datalist id={listId}>
            {COMMON_DIAGNOSES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.description}
              </option>
            ))}
          </datalist>
          <Input
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            onKeyDown={addOnEnter}
          />
          <Button variant="tonal" icon="add" disabled={!canAdd} onClick={add} className="sm:mt-6">
            Add
          </Button>
        </div>
      )}
    </div>
  );
};
