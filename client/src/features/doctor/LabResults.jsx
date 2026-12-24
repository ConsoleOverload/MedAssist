import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { labApi } from '../../api/endpoints.js';
import { LabReportPrintModal } from '../../components/print/LabReportPrintModal.jsx';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Badge, StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { ConfirmDialog } from '../../components/ui/Modal.jsx';
import { FilterTabs, PageHeader } from '../../components/ui/Page.jsx';
import { LAB_PRIORITY } from '../../constants/status.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDateTime, fullName } from '../../utils/format.js';
import { ReviewResultsDrawer } from './ReviewResultsDrawer.jsx';

const TABS = [
  {
    value: 'completed_pending_verification',
    label: 'To sign',
    empty: 'Nothing to sign',
    description: 'You are notified when the lab has results for you.',
  },
  {
    value: 'verified',
    label: 'Signed, not released',
    empty: 'Nothing is waiting to be released',
    description: 'Results you sign without releasing are kept here.',
  },
  { value: 'released', label: 'Released', empty: 'No released reports yet' },
];

/** The doctor's half of the lab workflow: read, sign, release. */
export const LabResults = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState(TABS[0].value);
  const [params] = useSearchParams();
  const [showAll, setShowAll] = useState(params.has('all')); // escalation notices link to ?all=1
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { type: 'review' | 'release' | 'print', order }
  const { run, isBusy } = useAction();

  const doctorId = showAll ? undefined : user.doctorProfile?._id;
  const { data, loading, error, reload } = useApi(
    ['lab-results', status, doctorId, page],
    (options) => labApi.list({ status, doctorId, page, limit: 20 }, options),
    { topics: ['lab'] }
  );
  const tab = TABS.find(({ value }) => value === status);
  const finish = () => {
    setDialog(null);
    reload();
  };

  return (
    <>
      <PageHeader
        title="Lab results"
        description="The lab enters results. You check and sign them, then release them to the patient."
      />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          label="Filter results"
          options={TABS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[rgb(var(--color-primary))]"
            checked={showAll}
            onChange={(event) => {
              setShowAll(event.target.checked);
              setPage(1);
            }}
          />
          Include tests ordered by other doctors
        </label>
      </div>
      <Card flush>
        <DataTable
          rows={data?.items}
          meta={data?.meta}
          onPageChange={setPage}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'task_alt', title: tab.empty, description: tab.description }}
          columns={[
            {
              header: 'Test',
              render: (order) => (
                <>
                  <p className="font-semibold">{order.testName}</p>
                  <p className="data text-xs text-on-surface-variant">{order.accessionNumber}</p>
                </>
              ),
            },
            { header: 'Patient', render: (order) => <PatientCell patient={order.patientId} /> },
            {
              header: 'Needs attention',
              render: (order) => {
                const flagged = order.results.filter((result) => result.flag !== 'normal');
                const critical = flagged.filter((result) => result.flag === 'critical');
                if (critical.length > 0) {
                  return (
                    <Badge tone="danger" icon="warning">
                      Critical: {critical.map((result) => result.parameter).join(', ')}
                    </Badge>
                  );
                }
                return flagged.length > 0 ? `${flagged.length} outside range` : 'All normal';
              },
            },
            { header: 'Priority', render: (order) => <StatusPill map={LAB_PRIORITY} status={order.priority} /> },
            {
              header: 'Entered by the lab',
              render: (order) => (
                <>
                  {order.resultsEnteredBy?.name ?? '—'}
                  <span className="block text-xs text-on-surface-variant">{formatDateTime(order.resultsEnteredAt)}</span>
                </>
              ),
            },
            {
              align: 'right',
              render: (order) =>
                order.status === 'completed_pending_verification' ? (
                  <Button size="sm" onClick={() => setDialog({ type: 'review', order })}>
                    Review and sign
                  </Button>
                ) : (
                  <div className="flex gap-2 md:justify-end">
                    <Button variant="outline" size="sm" icon="print" onClick={() => setDialog({ type: 'print', order })}>
                      Report
                    </Button>
                    {order.status === 'verified' && (
                      <Button size="sm" onClick={() => setDialog({ type: 'release', order })}>
                        Release
                      </Button>
                    )}
                  </div>
                ),
            },
          ]}
        />
      </Card>

      {dialog?.type === 'review' && (
        <ReviewResultsDrawer order={dialog.order} onClose={() => setDialog(null)} onDone={finish} />
      )}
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
