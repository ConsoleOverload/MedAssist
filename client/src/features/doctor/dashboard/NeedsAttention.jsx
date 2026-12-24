import { Link } from 'react-router-dom';
import { attentionApi } from '../../../api/endpoints.js';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { useFeatures } from '../../../hooks/useFeatures.js';
import { formatDate, formatTime, fullName, plural } from '../../../utils/format.js';

const Item = ({ to, title, detail, tone }) => (
  <li>
    <Link to={to} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-container-low">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-on-surface-variant">{detail}</span>
      </span>
      {tone}
    </Link>
  </li>
);

/** Work that has waited too long. Hidden completely when there is none. */
export const NeedsAttention = () => {
  const { missedCare } = useFeatures();
  const { data } = useApi(missedCare ? 'attention' : null, attentionApi.list, { topics: ['lab', 'queue'] });
  const { criticalResults = [], unsignedVisits = [] } = data ?? {};
  const total = criticalResults.length + unsignedVisits.length;
  if (total === 0) return null;

  return (
    <Card title="Needs attention" subtitle={plural(total, 'item')} icon="priority_high" flush>
      <ul className="max-h-80 divide-y divide-surface-container overflow-y-auto">
        {criticalResults.map((order) => (
          <Item
            key={order._id}
            to="/doctor/results"
            title={order.testName}
            detail={`${fullName(order.patientId)}, waiting since ${formatTime(order.resultsEnteredAt)}`}
            tone={<Badge tone="danger" icon="warning">Critical, overdue</Badge>}
          />
        ))}
        {unsignedVisits.map((visit) => (
          <Item
            key={visit._id}
            to={`/doctor/encounter/${visit.appointmentId}`}
            title={fullName(visit.patientId)}
            detail={`${visit.chiefComplaint || 'Visit'}, ${formatDate(visit.encounterDate)}`}
            tone={<Badge tone="attention">Not signed</Badge>}
          />
        ))}
      </ul>
    </Card>
  );
};
