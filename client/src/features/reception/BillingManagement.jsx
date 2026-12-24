import { useState } from 'react';
import { billingApi } from '../../api/endpoints.js';
import { InvoicePrintModal } from '../../components/print/InvoicePrintModal.jsx';
import { PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { FilterTabs, PageHeader } from '../../components/ui/Page.jsx';
import { INVOICE_STATUS } from '../../constants/status.js';
import { useApi } from '../../hooks/useApi.js';
import { formatDate, money } from '../../utils/format.js';
import { InvoiceFormModal } from './InvoiceFormModal.jsx';
import { PaymentModal } from './PaymentModal.jsx';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Part paid' },
  { value: 'paid', label: 'Paid' },
];

export const BillingManagement = () => {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { type: 'create' | 'pay' | 'print', invoice }
  const { data, loading, error, reload } = useApi(
    ['invoices', status, page],
    (options) => billingApi.list({ status, page, limit: 20 }, options),
    { topics: ['billing'] }
  );

  return (
    <>
      <PageHeader
        title="Billing"
        description="Create invoices, record payments and copays, and print receipts."
        actions={
          <Button icon="add" onClick={() => setDialog({ type: 'create' })}>
            New invoice
          </Button>
        }
      />
      <div className="mb-3 flex">
        <FilterTabs
          label="Filter invoices"
          options={FILTERS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      </div>
      <Card flush>
        <DataTable
          rows={data?.items}
          meta={data?.meta}
          onPageChange={setPage}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{
            icon: 'receipt_long',
            title: status ? 'No invoices with this status' : 'No invoices yet',
            description: status ? undefined : 'Create the first one with the New invoice button.',
          }}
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
            { header: 'Patient', render: (invoice) => <PatientCell patient={invoice.patientId} /> },
            { header: 'Status', render: (invoice) => <StatusPill map={INVOICE_STATUS} status={invoice.status} /> },
            { header: 'Total', align: 'right', className: 'data', render: (invoice) => money(invoice.totalAmount) },
            { header: 'Paid', align: 'right', className: 'data', render: (invoice) => money(invoice.paidAmount) },
            {
              header: 'Balance',
              align: 'right',
              className: 'data font-semibold',
              render: (invoice) => money(invoice.balanceAmount),
            },
            {
              align: 'right',
              render: (invoice) => (
                <div className="flex gap-2 md:justify-end">
                  <Button variant="outline" size="sm" icon="print" onClick={() => setDialog({ type: 'print', invoice })}>
                    {invoice.status === 'paid' ? 'Receipt' : 'Invoice'}
                  </Button>
                  {invoice.balanceAmount > 0 && invoice.status !== 'cancelled' && (
                    <Button size="sm" onClick={() => setDialog({ type: 'pay', invoice })}>
                      Record payment
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      {dialog?.type === 'create' && (
        <InvoiceFormModal
          onClose={() => setDialog(null)}
          onCreated={() => {
            setDialog(null);
            reload();
          }}
        />
      )}
      {dialog?.type === 'pay' && (
        <PaymentModal
          invoice={dialog.invoice}
          onClose={() => setDialog(null)}
          onPaid={(invoice) => {
            setDialog({ type: 'print', invoice }); // go straight to the receipt
            reload();
          }}
        />
      )}
      {dialog?.type === 'print' && <InvoicePrintModal invoice={dialog.invoice} onClose={() => setDialog(null)} />}
    </>
  );
};
