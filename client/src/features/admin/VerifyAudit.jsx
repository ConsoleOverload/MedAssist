import { useRef, useState } from 'react';
import { adminApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useFeatures } from '../../hooks/useFeatures.js';
import { formatDateTime } from '../../utils/format.js';

const downloadReceipt = (receipt) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `medassist-audit-receipt-${receipt.sealedUntil.slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

const Result = ({ result }) => {
  const checked = `${result.entriesChecked.toLocaleString()} entries checked.`;
  if (result.status === 'empty') {
    return <Alert tone="attention">Nothing has been sealed yet. Try again in a minute.</Alert>;
  }
  if (result.status === 'intact') {
    return (
      <Alert tone="success" icon="verified_user" title="The audit trail is intact">
        {checked} Nothing recorded up to {formatDateTime(result.sealedUntil)} has been changed.
      </Alert>
    );
  }
  return (
    <Alert title="The audit trail was altered">
      {result.reason}
      {result.from && ` Period: ${formatDateTime(result.from)} to ${formatDateTime(result.to)}.`} Do not restore or
      delete anything before this has been looked into.
    </Alert>
  );
};

/** Proves whether audit entries were changed after they were written, even directly in the database. */
export const VerifyAudit = () => {
  const { auditSeals } = useFeatures();
  const { run, isRunning, isBusy } = useAction();
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);
  if (!auditSeals) return null;

  const verify = (key, getReceipt) =>
    run(
      async () => {
        const receipt = await getReceipt?.();
        setResult(await adminApi.verifyAudit(receipt && { seal: receipt.seal, signature: receipt.signature }));
      },
      { key }
    );

  const onFile = (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // so that the same file can be chosen again
    if (!file) return;
    verify('receipt', async () => {
      try {
        return JSON.parse(await file.text());
      } catch {
        throw new Error('This file is not an audit receipt.');
      }
    });
  };

  return (
    <Card
      className="mb-5"
      title="Has anything been changed?"
      subtitle="New entries are sealed every minute. Save a receipt now and then, somewhere outside this system."
      icon="verified_user"
      action={
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onFile} />
          <Button variant="outline" size="sm" disabled={isBusy} isLoading={isRunning('receipt')} onClick={() => fileRef.current.click()}>
            Check against a receipt
          </Button>
          <Button size="sm" disabled={isBusy} isLoading={isRunning('verify')} onClick={() => verify('verify')}>
            Verify audit trail
          </Button>
        </div>
      }
      flush={!result}
    >
      {result && (
        <div className="space-y-3">
          <Result result={result} />
          {result.status === 'intact' && (
            <Button variant="outline" size="sm" icon="download" onClick={() => downloadReceipt(result.receipt)}>
              Save receipt
            </Button>
          )}
        </div>
      )}
    </Card>
  );
};
