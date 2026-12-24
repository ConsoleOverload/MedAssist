import { useState } from 'react';
import { billingApi } from '../../api/endpoints.js';
import { InvoicePrintModal } from '../../components/print/InvoicePrintModal.jsx';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { INVOICE_STATUS } from '../../constants/status.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDate, money } from '../../utils/format.js';

export const PatientInvoices = () => {
  const [page, setPage] = useState(1);
  const [printing, setPrinting] = useState(null);
  const { data, loading, error, reload } = useApi(
    ['my-invoices', page],
    (options) => billingApi.list({ page, limit: 20 }, options),
    { topics: ['notifications'] }
  );

  return (
    <>
      <PageHeader title="My bills" description="Pay at the front desk. Your receipt appears here afterwards." />
      <Card flush>
        <DataTable
          rows={data?.items}
          meta={data?.meta}
          onPageChange={setPage}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'receipt_long', title: 'No bills' }}
          columns={[
            {
              header: 'Invoice',
              render: (invoice) => (
                <>
                  <span className="data font-semibold">{invoice.invoiceNumber}</span>
                  <span className="block text-xs text-on-surface-variant">{formatDate(invoice.issueDate)}</span>
                </>
              ),
            },
            { header: 'For', render: (invoice) => invoice.items.map((item) => item.description).join(', ') },
            { header: 'Status', render: (invoice) => <StatusPill map={INVOICE_STATUS} status={invoice.status} /> },
            { header: 'Total', align: 'right', className: 'data', render: (invoice) => money(invoice.totalAmount) },
            { header: 'Balance due', align: 'right', className: 'data font-semibold', render: (invoice) => money(invoice.balanceAmount) },
            {
              align: 'right',
              render: (invoice) => (
                <Button variant="outline" size="sm" icon="print" onClick={() => setPrinting(invoice)}>
                  {invoice.status === 'paid' ? 'Receipt' : 'View'}
                </Button>
              ),
            },
          ]}
        />
      </Card>
      {printing && <InvoicePrintModal invoice={printing} onClose={() => setPrinting(null)} />}
    </>
  );
};
