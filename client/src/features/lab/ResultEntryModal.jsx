import { useState } from 'react';
import { labApi } from '../../api/endpoints.js';
import { Button, IconButton } from '../../components/ui/Button.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { Input, Select, Textarea } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { EMPTY_RESULT, RESULT_TEMPLATES } from '../../constants/clinical.js';
import { LAB_FLAG, toOptions } from '../../constants/status.js';
import { useAction } from '../../hooks/useAction.js';
import { fullName } from '../../utils/format.js';

const FLAG_OPTIONS = toOptions(LAB_FLAG, ['normal', 'low', 'high', 'critical']);
const LEGACY_FLAG_OPTIONS = toOptions(LAB_FLAG); // adds "abnormal", used by older records

const initialRows = (order) => {
  const source = order.results?.length ? order.results : (RESULT_TEMPLATES[order.testCode] ?? [EMPTY_RESULT]);
  return source.map((row, index) => ({ ...row, id: index }));
};

export const ResultEntryModal = ({ order, onClose, onDone }) => {
  const { run, isBusy } = useAction();
  const [rows, setRows] = useState(() => initialRows(order));
  const [notes, setNotes] = useState(order.technicianNotes ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const update = (id, field) => (event) =>
    setRows((previous) => previous.map((row) => (row.id === id ? { ...row, [field]: event.target.value } : row)));

  const isIncomplete = rows.some((row) => !row.parameter.trim() || !row.value.trim());

  const onSubmit = async (event) => {
    event.preventDefault();
    setShowErrors(isIncomplete);
    if (isIncomplete) return;
    const isDone = await run(
      () =>
        labApi.enterResults(order._id, {
          results: rows.map(({ parameter, value, unit, referenceRange, flag }) => ({
            parameter,
            value,
            unit,
            referenceRange,
            flag,
          })),
          technicianNotes: notes,
        }),
      { success: 'Results sent to the doctor to sign.' }
    );
    if (isDone) onDone();
  };

  return (
    <Modal
      title="Enter results"
      subtitle={`${order.testName}, ${fullName(order.patientId)} (${order.patientId?.mrn})`}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="results-form" isLoading={isBusy}>
            Send to the doctor
          </Button>
        </>
      }
    >
      <form id="results-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {showErrors && isIncomplete && <Alert>Every row needs a test name and a result.</Alert>}
        {rows.map((row, index) => (
          <div
            key={row.id}
            className="grid grid-cols-2 items-end gap-3 rounded-lg bg-surface-container-low p-3 md:grid-cols-[1.6fr_1fr_1fr_1.2fr_1fr_auto]"
          >
            <Input label="Test" className="max-md:col-span-2" value={row.parameter} onChange={update(row.id, 'parameter')} />
            <Input
              label="Result"
              inputClassName="data"
              inputMode="decimal"
              value={row.value}
              onChange={update(row.id, 'value')}
            />
            <Input label="Unit" value={row.unit} onChange={update(row.id, 'unit')} />
            <Input label="Reference range" inputClassName="data" value={row.referenceRange} onChange={update(row.id, 'referenceRange')} />
            <Select
              label="Flag"
              options={row.flag === 'abnormal' ? LEGACY_FLAG_OPTIONS : FLAG_OPTIONS}
              value={row.flag}
              onChange={update(row.id, 'flag')}
            />
            <IconButton
              icon="delete"
              label={`Remove row ${index + 1}`}
              disabled={rows.length === 1}
              onClick={() => setRows((previous) => previous.filter((item) => item.id !== row.id))}
            />
          </div>
        ))}
        <Button
          variant="tonal"
          size="sm"
          icon="add"
          onClick={() =>
            setRows((previous) => [...previous, { ...EMPTY_RESULT, id: Math.max(...previous.map((r) => r.id)) + 1 }])
          }
        >
          Add a row
        </Button>
        <Textarea
          label="Laboratory remarks"
          hint="Printed on the report."
          rows={2}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </form>
    </Modal>
  );
};
