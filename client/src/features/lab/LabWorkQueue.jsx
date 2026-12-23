import { useState } from 'react';
import { dashboardApi, labApi } from '../../api/index.js';
import { LabReportPrintModal } from '../../components/print/LabReportPrintModal.jsx';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Button, Card, ConfirmDialog, DataTable, FilterTabs, PageHeader, StatusPill } from '../../components/ui/index.js';
import { ROLES } from '../../constants/roles.js';
import { LAB_PRIORITY, LAB_STAGES, LAB_STATUS } from '../../constants/status.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDateTime, fullName } from '../../utils/format.js';
import { CollectSampleModal } from './CollectSampleModal.jsx';
import { ResultEntryModal } from './ResultEntryModal.jsx';
import { ReviewResultsDrawer } from './ReviewResultsDrawer.jsx';

const POLL_MS = 30000;
const STAGE_COUNT_KEYS = {
  ordered: 'ordered',
  sample_collected: 'sampleCollected',
  processing: 'processing',
  completed_pending_verification: 'pendingVerification',
  verified: 'verified',
};

/** The one thing to do next for an order, given its stage and who is looking. */
const NextStep = ({ order, canWork, isWaitingOnOthers, isBusy, onOpen, onStart }) => {
  switch (order.status) {
    case 'ordered':
      return canWork && <Button size="sm" onClick={() => onOpen('collect')}>Collect sample</Button>;
    case 'sample_collected':
      return canWork && <Button size="sm" isLoading={isBusy} onClick={onStart}>Start processing</Button>;
    case 'processing':
      return canWork && <Button size="sm" onClick={() => onOpen('results')}>Enter results</Button>;
    case 'completed_pending_verification':
      return (
        <>
          {canWork && <Button variant="outline" size="sm" onClick={() => onOpen('results')}>Correct</Button>}
          <Button size="sm" variant={isWaitingOnOthers ? 'outline' : 'primary'} onClick={() => onOpen('review')}>
            {isWaitingOnOthers ? 'View' : 'Review and sign'}
          </Button>
        </>
      );
    case 'verified':
      return (
        <>
          <Button variant="outline" size="sm" icon="print" onClick={() => onOpen('print')}>Report</Button>
          <Button size="sm" onClick={() => onOpen('release')}>Release</Button>
        </>
      );
    case 'released':
      return <Button variant="outline" size="sm" icon="print" onClick={() => onOpen('print')}>Report</Button>;
    default:
      return null;
  }
};

export const LabWorkQueue = () => {
  const { user } = useAuth();
  const isTechnician = user.role === ROLES.LAB_TECHNICIAN;
  const canWork = isTechnician || user.role === ROLES.ADMIN;

  // Doctors come here to sign results; the lab starts from the full queue.
  const [stage, setStage] = useState(user.role === ROLES.DOCTOR ? 'completed_pending_verification' : '');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { type, order }
  const { run, busy, isBusy } = useAction();

  const orders = useApi(['lab', stage, page], () => labApi.list({ status: stage, page, limit: 20 }), {
    pollMs: POLL_MS,
  });
  const stats = useApi(isTechnician ? 'lab-stats' : null, () => dashboardApi.getStats(), { pollMs: POLL_MS });

  const refresh = () => {
    orders.reload();
    stats.reload();
  };
  const finish = () => {
    setDialog(null);
    refresh();
  };

  return (
    <>
      <PageHeader
        title="Lab queue"
        description="Each order moves through six stages, from the doctor's request to the patient's report."
        actions={
          <Button variant="outline" icon="refresh" onClick={refresh}>
            Refresh
          </Button>
        }
      />
      <div className="mb-3 flex">
        <FilterTabs
          label="Filter by stage"
          value={stage}
          onChange={(value) => {
            setStage(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All' },
            ...LAB_STAGES.map((value) => ({
              value,
              label: LAB_STATUS[value].label,
              count: stats.data?.kpis[STAGE_COUNT_KEYS[value]],
            })),
          ]}
        />
      </div>

      <Card flush>
        <DataTable
          rows={orders.data?.items}
          meta={orders.data?.meta}
          onPageChange={setPage}
          loading={orders.loading}
          error={orders.error}
          onRetry={refresh}
          empty={{ icon: 'science', title: 'No orders at this stage', description: 'New orders appear here automatically.' }}
          columns={[
            {
              header: 'Test',
              render: (order) => (
                <>
                  <p className="font-semibold">{order.testName}</p>
                  <p className="data text-xs text-on-surface-variant">
                    {order.orderNumber}
                    {order.accessionNumber && `, ${order.accessionNumber}`}
                  </p>
                </>
              ),
            },
            { header: 'Patient', render: (order) => <PatientCell patient={order.patientId} /> },
            { header: 'Specimen', render: (order) => order.sampleType },
            {
              header: 'Ordered',
              render: (order) => (
                <>
                  {doctorName(order.doctorId)}
                  <span className="block text-xs text-on-surface-variant">{formatDateTime(order.createdAt)}</span>
                </>
              ),
            },
            { header: 'Priority', render: (order) => <StatusPill map={LAB_PRIORITY} status={order.priority} /> },
            { header: 'Stage', render: (order) => <StatusPill map={LAB_STATUS} status={order.status} /> },
            {
              align: 'right',
              render: (order) => (
                <div className="flex flex-wrap gap-2 md:justify-end">
                  <NextStep
                    order={order}
                    canWork={canWork}
                    isWaitingOnOthers={order.resultsEnteredBy?._id === user._id}
                    isBusy={busy === order._id}
                    onOpen={(type) => setDialog({ type, order })}
                    onStart={() =>
                      run(() => labApi.startProcessing(order._id), {
                        key: order._id,
                        success: 'Processing started.',
                      }).then(refresh)
                    }
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {dialog?.type === 'collect' && <CollectSampleModal order={dialog.order} onClose={() => setDialog(null)} onDone={finish} />}
      {dialog?.type === 'results' && <ResultEntryModal order={dialog.order} onClose={() => setDialog(null)} onDone={finish} />}
      {dialog?.type === 'review' && <ReviewResultsDrawer order={dialog.order} onClose={() => setDialog(null)} onDone={finish} />}
      {dialog?.type === 'print' && <LabReportPrintModal report={dialog.order} onClose={() => setDialog(null)} />}
      {dialog?.type === 'release' && (
        <ConfirmDialog
          title="Release this report to the patient?"
          confirmLabel="Release report"
          isLoading={isBusy}
          onClose={() => setDialog(null)}
          onConfirm={() =>
            run(() => labApi.release(dialog.order._id), { success: 'Report released to the patient.' }).then(finish)
          }
        >
          <p className="font-semibold text-on-surface">
            {dialog.order.testName}, {fullName(dialog.order.patientId)}
          </p>
          <p>The patient is notified and can see it straight away. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </>
  );
};
