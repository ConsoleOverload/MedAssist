import { SuggestBox } from '../../../components/shared/SuggestBox.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button, IconButton } from '../../../components/ui/Button.jsx';
import { DIAGNOSES } from '../../../constants/diagnoses.js';
import { searchDiagnoses, withKnownName } from '../../../utils/clinicalSearch.js';

const QUICK_SHOWN = 5;
const STARTERS = ['R50.9', 'J06.9', 'A09', 'I10', 'E11.9', 'K29.7'].map((code) =>
  DIAGNOSES.find((item) => item.code === code)
);

const isSame = (a, b) =>
  a.code || b.code ? a.code === b.code : a.description.toLowerCase() === b.description.toLowerCase();

/** The first diagnosis is the main one. */
const ranked = (diagnoses) =>
  diagnoses.map((item, position) => ({ ...item, type: position === 0 ? 'primary' : 'secondary' }));

/** Diagnoses found by everyday words. The ICD-10 code is filled in, so nobody has to know it. */
export const DiagnosisPicker = ({ diagnoses, onChange, text, onTextChange, usual, disabled, error }) => {
  const add = ({ code, description }) => {
    const next = { code, description, status: 'active' };
    if (!diagnoses.some((item) => isSame(item, next))) onChange(ranked([...diagnoses, next]));
  };
  const remove = (index) => onChange(ranked(diagnoses.filter((_, position) => position !== index)));

  const quick = [...usual.map(withKnownName), ...STARTERS.filter((starter) => !usual.some((item) => isSame(item, starter)))]
    .filter((item) => !diagnoses.some((chosen) => isSame(chosen, item)))
    .slice(0, QUICK_SHOWN);

  return (
    <div className="space-y-3">
      {disabled && <p className="text-sm font-medium">Diagnosis</p>}
      {diagnoses.length > 0 ? (
        <ul className="space-y-2">
          {diagnoses.map((diagnosis, index) => (
            <li
              key={diagnosis.code || diagnosis.description}
              className="flex min-h-12 items-center gap-3 rounded-lg border border-surface-container-high bg-surface-container-low py-1 pl-4 pr-2"
            >
              <span className="min-w-0 flex-1 text-base font-semibold">{diagnosis.description}</span>
              {diagnosis.code && <span className="data text-sm text-on-surface-variant">{diagnosis.code}</span>}
              {index === 0 && diagnoses.length > 1 && <Badge tone="info">Main</Badge>}
              {!disabled && (
                <IconButton
                  icon="close"
                  label={`Remove ${diagnosis.description}`}
                  className="!h-11 !w-11"
                  onClick={() => remove(index)}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        disabled && <p className="text-on-surface-variant">None recorded</p>
      )}
      {!disabled && (
        <>
          <SuggestBox
            label={diagnoses.length > 0 ? 'Add another diagnosis' : 'Diagnosis'}
            placeholder="Type in plain words, e.g. fever or sugar"
            text={text}
            onTextChange={onTextChange}
            options={searchDiagnoses(text, usual).map((item) => ({
              key: item.code,
              title: item.description,
              detail: item.code,
              value: item,
            }))}
            onPick={add}
            onUseTyped={(description) => add({ code: '', description })}
            error={error}
            inputProps={{ 'data-visit': 'diagnosis', maxLength: 300 }}
          />
          {diagnoses.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {quick.map((item) => (
                <Button key={item.code} variant="outline" size="lg" icon="add" onClick={() => add(item)}>
                  {item.description}
                </Button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
