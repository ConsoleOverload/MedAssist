import { useEffect } from 'react';
import { appointmentApi } from '../../api/index.js';
import { Icon } from '../../components/ui/index.js';
import { useApi } from '../../hooks/useApi.js';
import { useFeatures } from '../../hooks/useFeatures.js';
import { describeWait } from '../../utils/wait.js';

const REFRESH_MS = 60000;

/** Shown only while the patient is checked in and waiting. */
export const MyWaitCard = () => {
  const { waitTimes } = useFeatures();
  const { data: wait, reload } = useApi(waitTimes ? 'my-wait' : null, appointmentApi.getMyWait, {
    topics: ['queue', 'notifications'],
  });
  const isWaiting = Boolean(wait);

  // The estimate also shrinks with the clock, when nothing else happens.
  useEffect(() => {
    if (!isWaiting) return undefined;
    const timer = setInterval(() => !document.hidden && reload(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [isWaiting, reload]);

  if (!wait) return null;
  const time = describeWait(wait);
  const ahead = wait.position - 1;

  return (
    <section
      aria-live="polite"
      className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-xl bg-primary px-6 py-5 text-on-primary"
    >
      <div>
        <p className="text-sm opacity-90">Your token</p>
        <p className="data text-4xl font-bold">{wait.token}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xl font-semibold">
          {ahead === 0 ? 'You are next' : `${ahead} ${ahead === 1 ? 'person is' : 'people are'} ahead of you`}
        </p>
        <p className="text-sm opacity-90">
          {wait.doctor}, {wait.room}
        </p>
      </div>
      {time && (
        <div>
          <p className="flex items-center gap-2 text-lg font-semibold">
            <Icon name="schedule" />
            {time}
          </p>
          <p className="text-xs opacity-90">An estimate. Emergencies can change the order.</p>
        </div>
      )}
    </section>
  );
};
