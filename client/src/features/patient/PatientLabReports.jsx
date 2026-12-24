import { useState } from 'react';
import { labApi } from '../../api/endpoints.js';
import { LabReportPrintModal } from '../../components/print/LabReportPrintModal.jsx';
import { LabResultsTable } from '../../components/shared/LabResultsTable.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Pagination } from '../../components/ui/DataTable.jsx';
import { AsyncContent, EmptyState, Skeleton } from '../../components/ui/Feedback.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDate } from '../../utils/format.js';

export const PatientLabReports = () => {
  const [page, setPage] = useState(1);
  const [printing, setPrinting] = useState(null);
  // The API returns only verified and released reports to patients; nothing is filtered here.
  const reports = useApi(['my-lab-reports', page], (options) => labApi.list({ page, limit: 10 }, options), {
    topics: ['notifications'],
  });

  return (
    <>
      <PageHeader title="My lab reports" description="Reports appear here once your clinic has checked and released them." />
      <AsyncContent request={reports} skeleton={<Skeleton count={2} className="h-56" />}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <Card>
              <EmptyState icon="biotech" title="No reports yet" description="You get a notification when a report is ready." />
            </Card>
          ) : (
            <div className="space-y-5">
              {items.map((report) => (
                <Card
                  key={report._id}
                  icon="biotech"
                  title={report.testName}
                  subtitle={`Released ${formatDate(report.releasedAt)}, ordered by ${doctorName(report.doctorId)}`}
                  action={
                    <Button variant="outline" size="sm" icon="print" onClick={() => setPrinting(report)}>
                      Print
                    </Button>
                  }
                >
                  <LabResultsTable results={report.results} />
                  <p className="mt-3 text-sm text-on-surface-variant">
                    A result outside the reference range is not always a problem. Your doctor can explain what it means
                    for you.
                  </p>
                </Card>
              ))}
              <Pagination meta={meta} onChange={setPage} />
            </div>
          )
        }
      </AsyncContent>
      {printing && <LabReportPrintModal report={printing} onClose={() => setPrinting(null)} />}
    </>
  );
};
