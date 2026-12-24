import { useState } from 'react';
import { Link } from 'react-router-dom';
import { attentionApi } from '../../api/endpoints.js';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button, buttonClass } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { ConfirmDialog } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { useFeatures } from '../../hooks/useFeatures.js';
import { doctorName, formatDay, fullName, plural, todayISO } from '../../utils/format.js';

/** Patients whose doctor asked to see them again, with nothing booked. Hidden when there are none. */
export const FollowUpList = () => {
  const { missedCare } = useFeatures();
  const { data, reload } = useApi(missedCare ? 'attention' : null, attentionApi.list, { topics: ['queue'] });
  const { run, isBusy } = useAction();
  const [closing, setClosing] = useState(null);
  const [reason, setReason] = useState('');
  const followUps = data?.followUps ?? [];
  if (followUps.length === 0) return null;

  const close = async () => {
    const isDone = await run(() => attentionApi.settleFollowUp(closing._id, reason), {
      success: 'Removed from the list.',
    });
    if (!isDone) return;
    setClosing(null);
    setReason('');
    reload();
  };

  return (
    <>
      <Card
        title="Follow-ups to book"
        subtitle={`${plural(followUps.length, 'patient')} due back, with nothing booked`}
        icon="call"
        flush
      >
        <DataTable
          rows={followUps}
          columns={[
            { header: 'Patient', render: (item) => <PatientCell patient={item.patient} /> },
            { header: 'Phone', render: (item) => <span className="data">{item.patient.phone}</span> },
            { header: 'Doctor', render: (item) => doctorName(item.doctor) },
            {
              header: 'Due',
              render: (item) => (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="data">{formatDay(item.dueDate)}</span>
                  {item.dueDate.slice(0, 10) < todayISO() && <Badge tone="danger">Overdue</Badge>}
                </span>
              ),
            },
            {
              align: 'right',
              render: (item) => (
                <div className="flex gap-2 md:justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setClosing(item)}>
                    Not needed
                  </Button>
                  <Link to={`/receptionist/booking?patient=${item.patient._id}`} className={buttonClass({ size: 'sm' })}>
                    Book
                  </Link>
                </div>
              ),
            },
          ]}
        />
      </Card>
      {closing && (
        <ConfirmDialog
          title="Remove this follow-up from the list?"
          confirmLabel="Remove"
          isLoading={isBusy}
          onClose={() => setClosing(null)}
          onConfirm={close}
        >
          <p className="font-semibold text-on-surface">{fullName(closing.patient)}</p>
          <p>Use this when the patient was contacted and does not want or need the visit. Your name is recorded.</p>
          <Input label="Reason (optional)" value={reason} onChange={(event) => setReason(event.target.value)} />
        </ConfirmDialog>
      )}
    </>
  );
};
