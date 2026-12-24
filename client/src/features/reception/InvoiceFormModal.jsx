import { useState } from 'react';
import { billingApi, catalogApi } from '../../api/endpoints.js';
import { PatientPicker } from '../../components/shared/PatientPicker.jsx';
import { Button, IconButton } from '../../components/ui/Button.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { useRequestId } from '../../hooks/useRequestId.js';
import { money } from '../../utils/format.js';

const CATEGORY_OPTIONS = [
  { value: 'consultation', label: 'Consultation' },
  { value: 'lab', label: 'Laboratory' },
  { value: 'medication', label: 'Medication' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'other', label: 'Other' },
];
const INVOICE_CATEGORY = { consultation: 'consultation', lab: 'lab', procedure: 'procedure' };

let nextLineId = 0;
const newLine = (values = {}) => {
  nextLineId += 1;
  return { id: nextLineId, description: '', category: 'consultation', quantity: 1, unitPrice: '', ...values };
};

const lineTotal = ({ quantity, unitPrice }) => (Number(quantity) || 0) * (Number(unitPrice) || 0);

export const InvoiceFormModal = ({ onClose, onCreated }) => {
  const services = useApi('services', catalogApi.listServices);
  const { run, isBusy } = useAction();
  const { withId } = useRequestId();
  const [patient, setPatient] = useState(null);
  const [lines, setLines] = useState(() => [newLine()]);
  const [discount, setDiscount] = useState('');
  const [problem, setProblem] = useState('');

  const updateLine = (id, changes) =>
    setLines((previous) => previous.map((line) => (line.id === id ? { ...line, ...changes } : line)));

  const addService = (serviceId) => {
    const service = services.data.find((item) => item._id === serviceId);
    if (!service) return;
    const line = newLine({
      description: service.name,
      category: INVOICE_CATEGORY[service.category] ?? 'other',
      unitPrice: service.fee,
    });
    setLines((previous) => [...previous.filter((item) => item.description || item.unitPrice !== ''), line]);
  };

  const subtotal = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const total = subtotal - (Number(discount) || 0);

  const onSubmit = (event) => {
    event.preventDefault();
    if (!patient) return setProblem('Search for the patient first.');
    if (lines.some((line) => !line.description.trim() || line.unitPrice === '' || Number(line.quantity) < 1)) {
      return setProblem('Every line needs a description, a quantity and a price.');
    }
    if (total < 0) return setProblem('The discount cannot be more than the subtotal.');
    setProblem('');

    return run(
      () =>
        billingApi.create(
          withId({
            patientId: patient._id,
            items: lines.map(({ description, category, quantity, unitPrice }) => ({
              description,
              category,
              quantity,
              unitPrice,
            })),
            discount,
          })
        ),
      {
        success: (invoice) => `Invoice ${invoice.invoiceNumber} created.`,
        onError: (error) => {
          setProblem(error.message);
          return true;
        },
      }
    ).then((isDone) => isDone && onCreated());
  };

  return (
    <Modal
      title="New invoice"
      size="lg"
      onClose={onClose}
      footer={
        <>
          <p className="mr-auto text-sm">
            Total <span className="data ml-1 text-lg font-bold text-primary">{money(Math.max(0, total))}</span>
          </p>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="invoice-form" isLoading={isBusy}>
            Create invoice
          </Button>
        </>
      }
    >
      <form id="invoice-form" onSubmit={onSubmit} noValidate className="space-y-5">
        {problem && <Alert>{problem}</Alert>}
        <PatientPicker value={patient} onChange={setPatient} />
        <Select
          label="Add from the fee schedule"
          placeholder={services.loading ? 'Loading services…' : 'Choose a service to add it'}
          value=""
          onChange={(event) => addService(event.target.value)}
          options={(services.data ?? []).map((service) => ({
            value: service._id,
            label: `${service.name} (${money(service.fee)})`,
          }))}
        />
        <div className="space-y-3">
          <p className="text-sm font-medium">Charges</p>
          {lines.map((line, index) => (
            <div
              key={line.id}
              className="grid grid-cols-6 items-end gap-3 rounded-lg bg-surface-container-low p-3 sm:grid-cols-[1fr_9rem_5rem_7rem_auto]"
            >
              <Input
                label="Description"
                className="col-span-6 sm:col-span-1"
                value={line.description}
                onChange={(event) => updateLine(line.id, { description: event.target.value })}
              />
              <Select
                label="Type"
                className="col-span-6 sm:col-span-1"
                options={CATEGORY_OPTIONS}
                value={line.category}
                onChange={(event) => updateLine(line.id, { category: event.target.value })}
              />
              <Input
                label="Qty"
                type="number"
                min="1"
                className="col-span-2 sm:col-span-1"
                value={line.quantity}
                onChange={(event) => updateLine(line.id, { quantity: event.target.value })}
              />
              <Input
                label="Unit price"
                type="number"
                min="0"
                step="0.01"
                className="col-span-3 sm:col-span-1"
                value={line.unitPrice}
                onChange={(event) => updateLine(line.id, { unitPrice: event.target.value })}
              />
              <IconButton
                icon="delete"
                label={`Remove line ${index + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines((previous) => previous.filter((item) => item.id !== line.id))}
              />
            </div>
          ))}
          <Button variant="tonal" size="sm" icon="add" onClick={() => setLines((previous) => [...previous, newLine()])}>
            Add another charge
          </Button>
        </div>
        <Input
          label="Discount"
          type="number"
          min="0"
          step="0.01"
          className="max-w-40"
          value={discount}
          onChange={(event) => setDiscount(event.target.value)}
        />
      </form>
    </Modal>
  );
};
