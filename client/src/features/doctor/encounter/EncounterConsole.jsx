import { useParams } from 'react-router-dom';
import { encounterApi } from '../../../api/index.js';
import { ErrorState, Skeleton } from '../../../components/ui/index.js';
import { useApi } from '../../../hooks/useApi.js';
import { EncounterEditor } from './EncounterEditor.jsx';

export const EncounterConsole = () => {
  const { appointmentId } = useParams();
  const { data, loading, error, reload } = useApi(['encounter', appointmentId], () =>
    encounterApi.getByAppointment(appointmentId)
  );

  if (loading) return <Skeleton count={4} className="h-28" />;
  if (!data) return <ErrorState error={error} onRetry={reload} />;
  return <EncounterEditor key={data._id} encounter={data} />;
};
