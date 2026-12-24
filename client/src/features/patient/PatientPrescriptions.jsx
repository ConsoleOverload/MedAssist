import { useState } from 'react';
import { prescriptionApi } from '../../api/endpoints.js';
import { PrescriptionPrintModal } from '../../components/print/PrescriptionPrintModal.jsx';
import { StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Pagination } from '../../components/ui/DataTable.jsx';
import { AsyncContent, EmptyState, Skeleton } from '../../components/ui/Feedback.jsx';
import { Icon } from '../../components/ui/Icon.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { PRESCRIPTION_STATUS } from '../../constants/status.js';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDate } from '../../utils/format.js';
import { GuideText } from './GuideText.jsx';

/** A course that has run out is shown as completed, even though nobody closes it by hand. */
const shownStatus = ({ status, endsAt }) =>
  status === 'active' && endsAt && new Date(endsAt) < new Date() ? 'completed' : status;

const Medicine = ({ medicine }) => (
  <li className="rounded-lg bg-surface-container-low p-4">
    <p className="flex flex-wrap items-baseline justify-between gap-2">
      <span className="font-semibold">{medicine.name}</span>
      <span className="data text-sm font-semibold text-primary">{medicine.dosage}</span>
    </p>
    <p className="mt-1 text-sm">
      {medicine.frequency}, for {medicine.duration}
    </p>
    {medicine.instructions && <p className="mt-1 text-sm text-on-surface-variant">{medicine.instructions}</p>}
  </li>
);

export const PatientPrescriptions = () => {
  const [page, setPage] = useState(1);
  const [printing, setPrinting] = useState(null);
  const { run, isRunning, isBusy } = useAction();
  const prescriptions = useApi(
    ['my-prescriptions', page],
    (options) => prescriptionApi.list({ page, limit: 10 }, options),
    { topics: ['notifications'] }
  );

  const explain = (prescription) =>
    run(
      async () => {
        await prescriptionApi.explain(prescription._id);
        await prescriptions.reload();
      },
      { key: prescription._id }
    );

  return (
    <>
      <PageHeader title="My prescriptions" description="Your medicines, with a plain-language guide to taking them." />
      <AsyncContent request={prescriptions} skeleton={<Skeleton count={2} className="h-56" />}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <Card>
              <EmptyState icon="medication" title="No prescriptions yet" description="They appear here when your doctor issues them." />
            </Card>
          ) : (
            <div className="space-y-5">
              {items.map((prescription) => (
                <Card
                  key={prescription._id}
                  icon="medication"
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="data">{prescription.prescriptionNumber}</span>
                      <StatusPill map={PRESCRIPTION_STATUS} status={shownStatus(prescription)} />
                    </span>
                  }
                  subtitle={`${doctorName(prescription.doctorId)}, ${formatDate(prescription.issuedDate)}`}
                  action={
                    <Button variant="outline" size="sm" icon="print" onClick={() => setPrinting(prescription)}>
                      Print
                    </Button>
                  }
                >
                  <ul className="grid gap-3 md:grid-cols-2">
                    {prescription.medications.map((medicine, index) => (
                      <Medicine key={medicine._id ?? index} medicine={medicine} />
                    ))}
                  </ul>
                  {prescription.generalInstructions && (
                    <p className="mt-4 text-sm">
                      <span className="font-semibold">Your doctor&apos;s advice: </span>
                      {prescription.generalInstructions}
                    </p>
                  )}
                  {prescription.plainLanguageExplanation?.text ? (
                    <details className="group mt-4 rounded-lg border border-surface-container-high">
                      <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-semibold text-primary">
                        <Icon name="auto_awesome" />
                        How to take these medicines
                        <Icon name="expand_more" className="ml-auto transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="border-t border-surface-container px-4 py-3">
                        <GuideText text={prescription.plainLanguageExplanation.text} />
                        <p className="mt-4 border-t border-surface-container pt-3 text-xs text-on-surface-variant">
                          This guide helps you understand your prescription. It does not replace it. If anything is
                          unclear, ask your doctor or pharmacist.
                        </p>
                      </div>
                    </details>
                  ) : (
                    <Button
                      className="mt-4"
                      variant="tonal"
                      icon="auto_awesome"
                      disabled={isBusy}
                      isLoading={isRunning(prescription._id)}
                      onClick={() => explain(prescription)}
                    >
                      Explain in plain language
                    </Button>
                  )}
                </Card>
              ))}
              <Pagination meta={meta} onChange={setPage} />
            </div>
          )
        }
      </AsyncContent>
      {printing && <PrescriptionPrintModal prescription={printing} onClose={() => setPrinting(null)} />}
    </>
  );
};
