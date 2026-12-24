import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { encounterApi } from '../../../api/endpoints.js';
import { ErrorState, Skeleton } from '../../../components/ui/Feedback.jsx';
import { useApi } from '../../../hooks/useApi.js';
import { EncounterEditor } from './EncounterEditor.jsx';

const EncounterConsole = () => {
  const { appointmentId } = useParams();
  const [version, setVersion] = useState(0);
  const { data, loading, error, reload } = useApi(['encounter', appointmentId, version], (options) =>
    encounterApi.getByAppointment(appointmentId, options)
  );

  if (loading) return <Skeleton count={4} className="h-28" />;
  if (!data) return <ErrorState error={error} onRetry={reload} />;
  return <EncounterEditor key={version} encounter={data} onReload={() => setVersion((n) => n + 1)} />;
};

export default EncounterConsole;
