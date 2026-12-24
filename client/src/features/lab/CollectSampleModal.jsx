import { useState } from 'react';
import { labApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { formatDay, fullName } from '../../utils/format.js';

export const CollectSampleModal = ({ order, onClose, onDone }) => {
  const { run, isBusy } = useAction();
  const [accession, setAccession] = useState('');
  const patient = order.patientId;

  const onSubmit = async (event) => {
    event.preventDefault();
    const isDone = await run(() => labApi.collectSample(order._id, accession), {
      success: (updated) => `Sample recorded as ${updated.accessionNumber}.`,
    });
    if (isDone) onDone();
  };

  return (
    <Modal
      title="Record sample collection"
      subtitle={order.testName}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="collect-form" isLoading={isBusy}>
            Sample collected
          </Button>
        </>
      }
    >
      <form id="collect-form" onSubmit={onSubmit} className="space-y-4">
        <div className="rounded-lg bg-surface-container-low p-4">
          <p className="text-xs text-on-surface-variant">Confirm with the patient</p>
          <p className="text-base font-semibold">{fullName(patient)}</p>
          <p className="data text-sm">
            {patient?.mrn}, born {formatDay(patient?.dateOfBirth)}
          </p>
          <p className="mt-2 text-sm">Specimen: {order.sampleType}</p>
        </div>
        <Input
          label="Accession number"
          hint="Scan the tube's barcode, or leave blank to have one assigned."
          inputClassName="data uppercase"
          data-autofocus
          value={accession}
          onChange={(event) => setAccession(event.target.value)}
        />
      </form>
    </Modal>
  );
};
