import { labApi } from '../../api/index.js';
import { LabResultsTable } from '../../components/shared/LabResultsTable.jsx';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Alert, Button, Modal } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useAction.js';
import { formatDateTime } from '../../utils/format.js';

/** Results next to the button that signs them, so nothing is verified unseen. */
export const ReviewResultsDrawer = ({ order, onClose, onDone }) => {
  const { user } = useAuth();
  const { run, busy, isBusy } = useAction();
  const enteredByMe = order.resultsEnteredBy?._id === user._id;
  const criticalCount = order.results.filter((result) => result.flag === 'critical').length;

  const sign = (andRelease) =>
    run(
      async () => {
        await labApi.verify(order._id);
        if (andRelease) await labApi.release(order._id);
      },
      {
        key: andRelease ? 'release' : 'verify',
        success: andRelease ? 'Signed and released to the patient.' : 'Results verified.',
      }
    ).then(onDone); // refresh either way: verifying may have worked even if releasing did not

  return (
    <Modal
      side="right"
      title="Review and sign"
      subtitle={order.testName}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" disabled={enteredByMe || isBusy} isLoading={busy === 'release'} onClick={() => sign(true)}>
            Sign and release to patient
          </Button>
          <Button icon="draw" disabled={enteredByMe || isBusy} isLoading={busy === 'verify'} onClick={() => sign(false)}>
            Sign
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <PatientCell patient={order.patientId} />
        {criticalCount > 0 && (
          <Alert title={criticalCount === 1 ? '1 critical result' : `${criticalCount} critical results`}>
            Contact the patient or ward directly as well as signing.
          </Alert>
        )}
        {enteredByMe && (
          <Alert tone="attention">You entered these results, so another person must verify them.</Alert>
        )}
        <LabResultsTable results={order.results} />
        {order.technicianNotes && (
          <div>
            <p className="text-sm font-semibold">Laboratory remarks</p>
            <p className="whitespace-pre-line text-sm text-on-surface-variant">{order.technicianNotes}</p>
          </div>
        )}
        <p className="text-xs text-on-surface-variant">
          <span className="data">{order.accessionNumber}</span>, entered by {order.resultsEnteredBy?.name ?? 'the lab'},{' '}
          {formatDateTime(order.resultsEnteredAt)}
        </p>
      </div>
    </Modal>
  );
};
