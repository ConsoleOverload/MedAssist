import { CLINIC } from '../../constants/clinic.js';
import { INVOICE_STATUS } from '../../constants/status.js';
import { formatDate, fullName, money } from '../../utils/format.js';
import { StatusPill } from '../ui/Badge.jsx';
import { DocumentFacts, PrintModal } from './PrintModal.jsx';

const METHOD_LABELS = { bank_transfer: 'bank transfer' };

const TotalRow = ({ label, value, strong }) => (
  <div className={strong ? 'flex justify-between border-t border-outline-variant pt-1.5 font-semibold' : 'flex justify-between'}>
    <dt>{label}</dt>
    <dd className="data">{value}</dd>
  </div>
);

export const InvoicePrintModal = ({ invoice, onClose }) => {
  const patient = invoice.patientId ?? {};
  return (
    <PrintModal
      title="Invoice and receipt"
      documentTitle={invoice.status === 'paid' ? 'Receipt' : 'Invoice'}
      onClose={onClose}
      aside={
        <>
          <StatusPill map={INVOICE_STATUS} status={invoice.status} />
          <p className="data mt-1 font-semibold">{invoice.invoiceNumber}</p>
          <p>Issued {formatDate(invoice.issueDate)}</p>
        </>
      }
    >
      <DocumentFacts
        facts={[
          { label: 'Billed to', value: fullName(patient) },
          { label: 'MRN', value: patient.mrn, mono: true },
          { label: 'Insurance', value: patient.insuranceProvider || 'Self-pay' },
          { label: 'Policy number', value: patient.insurancePolicyNumber, mono: true },
        ]}
      />
      <table className="w-full border border-surface-container-high text-left text-sm">
        <thead>
          <tr className="section-label bg-surface-container-low">
            <th scope="col" className="px-3 py-2">Description</th>
            <th scope="col" className="px-3 py-2 text-right">Qty</th>
            <th scope="col" className="px-3 py-2 text-right">Unit price</th>
            <th scope="col" className="px-3 py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-container-high">
          {invoice.items.map((item, index) => (
            <tr key={item._id ?? index}>
              <td className="px-3 py-2">{item.description}</td>
              <td className="data px-3 py-2 text-right">{item.quantity}</td>
              <td className="data px-3 py-2 text-right">{money(item.unitPrice)}</td>
              <td className="data px-3 py-2 text-right">{money(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="mt-4 flex justify-end">
        <dl className="w-64 space-y-1.5">
          <TotalRow label="Subtotal" value={money(invoice.subtotal)} />
          {invoice.discount > 0 && <TotalRow label="Discount" value={`-${money(invoice.discount)}`} />}
          {invoice.tax > 0 && <TotalRow label="Tax" value={money(invoice.tax)} />}
          <TotalRow label="Total" value={money(invoice.totalAmount)} strong />
          <TotalRow label="Paid" value={money(invoice.paidAmount)} />
          <TotalRow label="Balance due" value={money(invoice.balanceAmount)} strong />
        </dl>
      </section>
      {invoice.payments?.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-1 font-semibold">Payments received</h2>
          <ul className="divide-y divide-surface-container-high border-y border-surface-container-high">
            {invoice.payments.map((payment) => (
              <li key={payment._id} className="flex justify-between gap-4 py-1.5">
                <span>
                  <span className="data font-semibold">{payment.receiptNumber}</span>, {formatDate(payment.paidAt)}, by{' '}
                  {METHOD_LABELS[payment.method] ?? payment.method}
                </span>
                <span className="data">{money(payment.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-6 text-xs text-on-surface-variant">Questions about this bill? Contact {CLINIC.billingEmail}.</p>
    </PrintModal>
  );
};
