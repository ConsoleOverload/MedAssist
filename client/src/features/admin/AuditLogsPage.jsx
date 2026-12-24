import { useState } from 'react';
import { adminApi } from '../../api/endpoints.js';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { ROLE_LABELS } from '../../constants/roles.js';
import { AUDIT_OUTCOME, toOptions } from '../../constants/status.js';
import { useApi } from '../../hooks/useApi.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { formatDate } from '../../utils/format.js';
import { VerifyAudit } from './VerifyAudit.jsx';

const OUTCOME_OPTIONS = toOptions(AUDIT_OUTCOME);

const describeDetails = (details = {}) =>
  Object.entries(details)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
    .join('; ');

export const AuditLogsPage = () => {
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState('');
  const [page, setPage] = useState(1);
  const action = useDebounce(text.trim());
  const { data, loading, error, reload } = useApi(['audit', action, outcome, page], (options) =>
    adminApi.listAuditLogs({ action, outcome, page, limit: 50 }, options)
  );

  return (
    <>
      <PageHeader
        title="Audit trail"
        description="Every sign-in, record view and clinical action. Entries cannot be changed or deleted."
      />
      <VerifyAudit />
      <Card flush>
        <div className="flex flex-wrap gap-3 border-b border-surface-container p-4">
          <Input
            aria-label="Filter by action"
            type="search"
            icon="search"
            placeholder="Action, e.g. LAB or LOGIN"
            className="w-full sm:w-80"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Filter by outcome"
            placeholder="All outcomes"
            options={OUTCOME_OPTIONS}
            className="w-full sm:w-48"
            value={outcome}
            onChange={(event) => {
              setOutcome(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <DataTable
          rows={data?.items}
          meta={data?.meta}
          onPageChange={setPage}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'policy', title: 'No entries match' }}
          columns={[
            {
              header: 'Action',
              render: (entry) => <span className="data text-xs font-semibold">{entry.action}</span>,
            },
            {
              header: 'When',
              render: (entry) => (
                <>
                  <span className="whitespace-nowrap">{formatDate(entry.createdAt)}</span>
                  <span className="data block text-xs text-on-surface-variant">
                    {new Date(entry.createdAt).toLocaleTimeString()}
                  </span>
                </>
              ),
            },
            {
              header: 'Who',
              render: (entry) => (
                <>
                  <span className="font-medium">{entry.actorName}</span>
                  <span className="block text-xs text-on-surface-variant">
                    {ROLE_LABELS[entry.actorRole] ?? 'Not signed in'}
                  </span>
                </>
              ),
            },
            {
              header: 'Record',
              render: (entry) => (
                <>
                  {entry.resourceType}
                  <span className="data block break-all text-xs text-on-surface-variant">{entry.resourceId}</span>
                </>
              ),
            },
            { header: 'Outcome', render: (entry) => <StatusPill map={AUDIT_OUTCOME} status={entry.outcome} /> },
            {
              header: 'From',
              render: (entry) => (
                <>
                  <span className="data text-xs">{entry.ipAddress || '—'}</span>
                  <span className="block max-w-44 truncate text-xs text-on-surface-variant" title={entry.userAgent}>
                    {entry.userAgent}
                  </span>
                </>
              ),
            },
            {
              header: 'Details',
              className: 'max-w-xs',
              render: (entry) => <span className="break-words text-xs">{describeDetails(entry.details)}</span>,
            },
          ]}
        />
      </Card>
    </>
  );
};
