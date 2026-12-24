import { useState } from 'react';
import { AllergyTags } from '../../../components/shared/PatientIdentity.jsx';
import { SuggestBox } from '../../../components/shared/SuggestBox.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Textarea } from '../../../components/ui/Form.jsx';
import { STARTER_MEDICINES } from '../../../constants/medicines.js';
import { matchedBrand, searchMedicines } from '../../../utils/clinicalSearch.js';
import { formatDate, formatDateTime } from '../../../utils/format.js';
import { MedicineItem } from './MedicineItem.jsx';
import { SafetyNotice } from './SafetyNotice.jsx';
import { missingFrom, notYetIn, toRow } from './medicineRows.js';

const USUAL_SHOWN = 8;

const summary = ({ dosage, frequency, duration }) => [dosage, frequency, duration].filter(Boolean).join(', ');

const Issued = ({ prescriptions, onPrint }) => (
  <ul className="mb-4 divide-y divide-surface-container-high rounded-lg bg-surface-container-low px-4">
    {prescriptions.map((prescription) => (
      <li key={prescription._id} className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="font-semibold">
            Issued {formatDateTime(prescription.createdAt)}{' '}
            <span className="data text-sm font-normal">{prescription.prescriptionNumber}</span>
          </p>
          <p>{prescription.medications.map(({ name, dosage }) => `${name} ${dosage}`).join(', ')}</p>
        </div>
        <Button variant="outline" size="lg" icon="print" onClick={() => onPrint([prescription])}>
          Print
        </Button>
      </li>
    ))}
  </ul>
);

const LastPrescription = ({ prescription, onRepeat, isUsed }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-container-low px-4 py-3">
    <div className="min-w-0 flex-1 basis-64">
      <p className="font-semibold">Last prescription, {formatDate(prescription.issuedDate)}</p>
      <p>{prescription.medications.map(({ name, dosage }) => `${name} ${dosage}`).join(', ')}</p>
    </div>
    <Button variant="tonal" size="lg" icon="replay" disabled={isUsed} onClick={onRepeat}>
      {isUsed ? 'Added' : 'Repeat'}
    </Button>
  </div>
);

/**
 * `rows` are the medicines being written. `last` is the patient's previous prescription, `usual`
 * the medicines this doctor prescribes most. Nothing is issued until the visit is finished, or
 * until "Issue now" for when the patient needs it earlier.
 */
export const PrescriptionCard = ({
  patient,
  rows,
  onChange,
  text,
  onTextChange,
  usual,
  last,
  issued,
  onPrint,
  safetyCheck,
  advice,
  onAdviceChange,
  isSigned,
  isBusy,
  isIssuing,
  onIssue,
  error,
  showMissing,
}) => {
  const [openRow, setOpenRow] = useState(null);

  const add = (medicines) => {
    const added = notYetIn(rows, medicines).map(toRow);
    onChange([...rows, ...added]);
    setOpenRow(added.find((row) => missingFrom(row).length > 0)?.rowId ?? null);
  };

  if (isSigned) {
    return (
      <Card title="Medicines" icon="medication">
        {issued.length > 0 ? (
          <Issued prescriptions={issued} onPrint={onPrint} />
        ) : (
          <p className="text-on-surface-variant">No medicines were prescribed in this visit.</p>
        )}
      </Card>
    );
  }

  const options = searchMedicines(text, usual).map((item) => {
    const brand = matchedBrand(text, item.brands);
    const detail = item.regimen ? `Your usual: ${summary(item.regimen)}` : item.strengths.join(', ');
    return {
      key: item.name,
      title: item.name,
      detail: brand ? `${brand}. ${detail}` : detail,
      value: item.regimen ?? { name: item.name },
    };
  });
  // A new doctor sees the starters; they give way as MedAssist learns what the doctor uses.
  const quick = notYetIn(rows, [...usual, ...notYetIn(usual, STARTER_MEDICINES)]).slice(0, USUAL_SHOWN);

  return (
    <Card title="Medicines" icon="medication">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 md:hidden">
          <span className="font-medium">Allergies</span>
          <AllergyTags allergies={patient.allergies} />
        </div>
        {issued.length > 0 && <Issued prescriptions={issued} onPrint={onPrint} />}
        {last && (
          <LastPrescription
            prescription={last}
            isUsed={notYetIn(rows, last.medications).length === 0}
            onRepeat={() => add(last.medications)}
          />
        )}
        {rows.length > 0 && (
          <ul className="space-y-2">
            {rows.map((row) => (
              <MedicineItem
                key={row.rowId}
                medicine={row}
                isOpen={row.rowId === openRow}
                showMissing={showMissing}
                onOpen={() => setOpenRow(row.rowId)}
                onClose={() => setOpenRow(null)}
                onChange={(changes) =>
                  onChange(rows.map((other) => (other.rowId === row.rowId ? { ...other, ...changes } : other)))
                }
                onRemove={() => onChange(rows.filter((other) => other.rowId !== row.rowId))}
              />
            ))}
          </ul>
        )}
        {rows.length > 0 && safetyCheck && <SafetyNotice check={safetyCheck} />}
        <SuggestBox
          label={rows.length > 0 ? 'Add another medicine' : 'Add a medicine'}
          placeholder="Type a medicine or brand name"
          text={text}
          onTextChange={onTextChange}
          options={options}
          onPick={(medicine) => add([medicine])}
          onUseTyped={(name) => add([{ name }])}
          error={error}
          inputProps={{ 'data-visit': 'medicine', maxLength: 200 }}
        />
        {quick.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium">{usual.length > 0 ? 'Your usual medicines' : 'Common medicines'}</p>
            <div className="flex flex-wrap gap-2">
              {quick.map((medicine) => (
                <Button
                  key={medicine.name}
                  variant="outline"
                  size="lg"
                  icon="add"
                  title={summary(medicine)}
                  onClick={() => add([medicine])}
                >
                  {medicine.name} {medicine.dosage}
                </Button>
              ))}
            </div>
          </div>
        )}
        {rows.length > 0 && (
          <>
            <Textarea
              label="Advice for the patient (optional)"
              rows={2}
              value={advice}
              onChange={(event) => onAdviceChange(event.target.value)}
            />
            <Button
              variant="ghost"
              icon="send"
              disabled={isBusy || rows.some((row) => missingFrom(row).length > 0)}
              isLoading={isIssuing}
              onClick={onIssue}
            >
              Issue now, before finishing the visit
            </Button>
          </>
        )}
      </div>
    </Card>
  );
};
