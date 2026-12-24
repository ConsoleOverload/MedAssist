import { StatusPill } from '../../../components/ui/Badge.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { AsyncContent, Skeleton } from '../../../components/ui/Feedback.jsx';
import { LAB_FLAG } from '../../../constants/status.js';
import { formatDate, fullName } from '../../../utils/format.js';

const Section = ({ title, children }) => (
  <section className="border-t border-surface-container pt-3 first:border-0 first:pt-0">
    <h3 className="mb-1 text-xs font-semibold text-on-surface-variant">{title}</h3>
    <div className="text-sm">{children}</div>
  </section>
);

const None = ({ children }) => <p className="text-on-surface-variant">{children}</p>;

/** Pre-consultation briefing. Everything here is quoted from the chart, with its date. */
export const CareSummaryRail = ({ request, patient }) => (
  <Card title="AI Pulmonary Care Summary" subtitle={patient ? fullName(patient) : undefined} icon="clinical_notes">
    <AsyncContent request={request} skeleton={<Skeleton count={4} className="h-12" />}>
      {({ patient: chart, lastVisit, activeMedications, recentLabs }) => (
        <div className="space-y-3">
          <Section title="Known conditions">
            {chart.medicalHistory?.length > 0 ? chart.medicalHistory.join(', ') : <None>None recorded</None>}
          </Section>
          <Section title={lastVisit ? `Last visit, ${formatDate(lastVisit.date)}` : 'Last visit'}>
            {lastVisit ? (
              <>
                <p>{lastVisit.approvedSummary || lastVisit.chiefComplaint}</p>
                {lastVisit.followUp && <p className="mt-1.5 font-medium">Follow-up: {lastVisit.followUp}</p>}
              </>
            ) : (
              <None>No earlier signed visits</None>
            )}
          </Section>
          <Section title="Current medicines">
            {activeMedications.length > 0 ? (
              <ul className="space-y-1">
                {activeMedications.map((medicine, index) => (
                  <li key={index}>
                    <span className="font-semibold">{medicine.name}</span>{' '}
                    <span className="data text-xs">{medicine.dosage}</span>
                    <span className="block text-xs text-on-surface-variant">{medicine.frequency}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <None>None recorded</None>
            )}
          </Section>
          <Section title="Recent lab results">
            {recentLabs.length > 0 ? (
              <ul className="space-y-2">
                {recentLabs.map((lab) => (
                  <li key={lab._id}>
                    <p>
                      {lab.testName} <span className="text-xs text-on-surface-variant">{formatDate(lab.verifiedAt)}</span>
                    </p>
                    {lab.flagged.length === 0 ? (
                      <None>All normal</None>
                    ) : (
                      lab.flagged.map((result) => (
                        <p key={result.parameter} className="mt-1 flex flex-wrap items-center gap-2">
                          <span>{result.parameter}</span>
                          <span className="data font-semibold">
                            {result.value} {result.unit}
                          </span>
                          <StatusPill map={LAB_FLAG} status={result.flag} />
                        </p>
                      ))
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <None>No verified results</None>
            )}
          </Section>
          <p className="border-t border-surface-container pt-3 text-xs text-on-surface-variant">
            Compiled from this patient&apos;s records. AI visit summaries appear only after a clinician approved them.
          </p>
        </div>
      )}
    </AsyncContent>
  </Card>
);
