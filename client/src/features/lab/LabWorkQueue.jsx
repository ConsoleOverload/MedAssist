import { useState } from 'react';
import { dashboardApi, labApi } from '../../api/endpoints.js';
import { LabReportPrintModal } from '../../components/print/LabReportPrintModal.jsx';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { FilterTabs, PageHeader } from '../../components/ui/Page.jsx';
import { LAB_PRIORITY, LAB_STAGES, LAB_STATUS } from '../../constants/status.js';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDateTime } from '../../utils/format.js';
import { CollectSampleModal } from './CollectSampleModal.jsx';
import { ResultEntryModal } from './ResultEntryModal.jsx';

const STAGE_COUNT_KEYS = {
  ordered: 'ordered',
  sample_collected: 'sampleCollected',
  processing: 'processing',
  completed_pending_verification: 'pendingVerification',
  verified: 'verified',
};

/** The technician's next step. Once results are entered, the order is in the doctor's hands. */
const NextStep = ({ order, isBusy, onOpen, onStart }) => {
  switch (order.status) {
    case 'ordered':
      return <Button size="sm" onClick={() => onOpen('collect')}>Collect sample</Button>;
    case 'sample_collected':
      return <Button size="sm" isLoading={isBusy} onClick={onStart}>Start processing</Button>;
    case 'processing':
      return <Button size="sm" onClick={() => onOpen('results')}>Enter results</Button>;
    case 'completed_pending_verification':
      return <Button variant="outline" size="sm" onClick={() => onOpen('results')}>Correct results</Button>;
    case 'verified':
    case 'released':
      return <Button variant="outline" size="sm" icon="print" onClick={() => onOpen('print')}>Report</Button>;
    default:
      return null;
  }
};

export const LabWorkQueue = () => {
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { type, order }
  const { run, busy } = useAction();

  const orders = useApi(['lab', stage, page], () => labApi.list({ status: stage, page, limit: 20 }), {
    topics: ['lab'],
  });
  const stats = useApi('lab-stats', () => dashboardApi.getStats(), { topics: ['lab'] });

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
        title="Test queue"
        description="Collect the sample, run the test and enter the results. The doctor then signs and releases them."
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
              className: 'min-w-40',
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
      {dialog?.type === 'print' && <LabReportPrintModal report={dialog.order} onClose={() => setDialog(null)} />}
    </>
  );
};
