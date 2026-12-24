import { useNavigate } from 'react-router-dom';
import { appointmentApi } from '../../api/endpoints.js';
import { useAction } from '../../hooks/useAction.js';

/** Calls a waiting patient in when needed, then opens their chart. */
export const useOpenVisit = () => {
  const navigate = useNavigate();
  const { run, isRunning } = useAction();

  const openVisit = (visit) =>
    run(
      async () => {
        if (['arrived', 'booked'].includes(visit.status)) {
          await appointmentApi.updateStatus(visit._id, 'in-consultation');
        }
        navigate(`/doctor/encounter/${visit._id}`);
      },
      { key: visit._id }
    );

  return { openVisit, isRunning };
};
