import { useState } from 'react';
import { labApi } from '../../../api/endpoints.js';
import { StatusPill } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input, Select } from '../../../components/ui/Form.jsx';
import { LAB_TESTS } from '../../../constants/clinical.js';
import { LAB_PRIORITY, LAB_STATUS, toOptions } from '../../../constants/status.js';
import { useAction } from '../../../hooks/useAction.js';
import { useRequestId } from '../../../hooks/useRequestId.js';

const TEST_OPTIONS = LAB_TESTS.map(({ testCode, testName }) => ({ value: testCode, label: testName }));
const PRIORITY_OPTIONS = toOptions(LAB_PRIORITY);

export const LabOrders = ({ encounterId, patientId, ordered }) => {
  const { run, isBusy } = useAction();
  const { withId, done } = useRequestId();
  const [testCode, setTestCode] = useState('');
  const [priority, setPriority] = useState('routine');
  const [clinicalNotes, setClinicalNotes] = useState('');

  const order = async () => {
    const test = LAB_TESTS.find((item) => item.testCode === testCode);
    const isDone = await run(() => labApi.create(withId({ ...test, encounterId, patientId, priority, clinicalNotes })), {
      success: `${test.testName} ordered.`,
    });
    if (!isDone) return;
    done();
    setTestCode('');
    setPriority('routine');
    setClinicalNotes('');
    ordered.reload();
  };

  return (
    <>
      {ordered.data?.items.length > 0 && (
        <ul className="mb-4 divide-y divide-surface-container rounded-lg bg-surface-container-low px-3">
          {ordered.data.items.map((item) => (
            <li key={item._id} className="flex items-center justify-between gap-3 py-2 text-sm">
              {item.testName}
              <StatusPill map={LAB_STATUS} status={item.status} />
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-3 gap-3">
        <Select
          label="Test"
          className="col-span-2"
          placeholder="Choose a test"
          options={TEST_OPTIONS}
          value={testCode}
          onChange={(event) => setTestCode(event.target.value)}
        />
        <Select label="Priority" options={PRIORITY_OPTIONS} value={priority} onChange={(event) => setPriority(event.target.value)} />
        <Input
          label="Note for the lab"
          className="col-span-3"
          value={clinicalNotes}
          onChange={(event) => setClinicalNotes(event.target.value)}
        />
      </div>
      <Button
        className="mt-3 w-full"
        variant={priority === 'stat' ? 'danger' : 'outline'}
        icon="biotech"
        disabled={!testCode}
        isLoading={isBusy}
        onClick={order}
      >
        {priority === 'stat' ? 'Order STAT test' : 'Order test'}
      </Button>
    </>
  );
};
