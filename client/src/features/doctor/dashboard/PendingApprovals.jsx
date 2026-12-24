import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { EmptyState } from '../../../components/ui/Feedback.jsx';
import { formatDateTime, fullName } from '../../../utils/format.js';
import { ReviewResultsDrawer } from '../ReviewResultsDrawer.jsx';

/** Reports waiting for this doctor's signature (ABG, polysomnography and any other lab test). */
export const PendingApprovals = ({ orders, total, onChanged }) => {
  const [reviewing, setReviewing] = useState(null);
  return (
    <Card
      title="Lab results to sign"
      icon="draw"
      action={total > 0 && <Badge tone="attention">{total} to sign</Badge>}
      flush
    >
      {orders.length === 0 ? (
        <EmptyState icon="task_alt" title="Nothing to sign" description="Results appear here once the lab has entered them." />
      ) : (
        <ul className="divide-y divide-surface-container">
          {orders.map((order) => {
            const critical = order.results.filter((result) => result.flag === 'critical');
            return (
              <li key={order._id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{order.testName}</p>
                  <p className="text-xs text-on-surface-variant">
                    {fullName(order.patientId)}, {formatDateTime(order.resultsEnteredAt)}
                  </p>
                  {critical.length > 0 && (
                    <Badge tone="danger" icon="warning" className="mt-1">
                      Critical: {critical.map((result) => result.parameter).join(', ')}
                    </Badge>
                  )}
                </div>
                <Button size="sm" variant={critical.length > 0 ? 'primary' : 'tonal'} onClick={() => setReviewing(order)}>
                  Review
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {total > orders.length && (
        <Link to="/doctor/results" className="block border-t border-surface-container px-5 py-3 text-sm font-semibold text-secondary hover:underline">
          See all {total}
        </Link>
      )}
      {reviewing && (
        <ReviewResultsDrawer
          order={reviewing}
          onClose={() => setReviewing(null)}
          onDone={() => {
            setReviewing(null);
            onChanged();
          }}
        />
      )}
    </Card>
  );
};
