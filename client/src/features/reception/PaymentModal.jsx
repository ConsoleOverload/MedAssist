import { useState } from 'react';
import { billingApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useRequestId } from '../../hooks/useRequestId.js';
import { fullName, money } from '../../utils/format.js';

const METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'online', label: 'Online' },
];

export const PaymentModal = ({ invoice, onClose, onPaid }) => {
  const { run, isBusy } = useAction();
  const { withId } = useRequestId();
  const [amount, setAmount] = useState(String(invoice.balanceAmount));
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState({});

  const onSubmit = async (event) => {
    event.preventDefault();
    const value = Number(amount);
    const found = {
      amount:
        value > 0 && value <= invoice.balanceAmount
          ? null
          : `Enter an amount up to ${money(invoice.balanceAmount)}`,
      method: method ? null : 'Choose how it was paid',
    };
    setErrors(found);
    if (found.amount || found.method) return;

    let updated;
    const isDone = await run(
      async () => {
        updated = await billingApi.recordPayment(
          invoice._id,
          withId({ amount: value, method, transactionReference: reference })
        );
      },
      { success: `Payment of ${money(value)} recorded.` }
    );
    if (isDone) onPaid(updated);
  };

  return (
    <Modal
      title="Record a payment"
      subtitle={`${fullName(invoice.patientId)}, invoice ${invoice.invoiceNumber}`}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="payment-form" isLoading={isBusy}>
            Record payment
          </Button>
        </>
      }
    >
      <form id="payment-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <p className="flex items-baseline justify-between rounded-lg bg-surface-container-low px-4 py-3">
          <span className="text-sm">Balance due</span>
          <span className="data text-lg font-semibold text-primary">{money(invoice.balanceAmount)}</span>
        </p>
        <Input
          label="Amount received"
          type="number"
          min="0.01"
          step="0.01"
          required
          hint="Lower this for a copay or part payment."
          value={amount}
          error={errors.amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        <Select
          label="Paid by"
          placeholder="Choose"
          required
          options={METHOD_OPTIONS}
          value={method}
          error={errors.method}
          onChange={(event) => setMethod(event.target.value)}
        />
        <Input
          label="Reference"
          hint="Card authorization or claim number, if any"
          inputClassName="data"
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
      </form>
    </Modal>
  );
};
