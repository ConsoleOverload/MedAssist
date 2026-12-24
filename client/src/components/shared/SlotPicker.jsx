import clsx from 'clsx';
import { doctorApi } from '../../api/endpoints.js';
import { useApi } from '../../hooks/useApi.js';
import { doctorName, formatDay, money, todayISO } from '../../utils/format.js';
import { AsyncContent, EmptyState, Skeleton } from '../ui/Feedback.jsx';
import { Input, Select } from '../ui/Form.jsx';

const UNAVAILABLE_LABELS = { 'Already Booked': 'Booked', 'Scheduled Break': 'Break', 'Time Passed': 'Past' };

const Slot = ({ slot, isSelected, onSelect }) => (
  <button
    type="button"
    disabled={!slot.isAvailable}
    aria-pressed={isSelected}
    onClick={() => onSelect(slot.startTime)}
    className={clsx(
      'rounded-lg border px-2 py-2 text-center transition-colors',
      isSelected && 'border-primary bg-primary text-on-primary',
      !isSelected &&
        slot.isAvailable &&
        'border-outline-variant bg-surface-container-lowest hover:border-secondary hover:bg-surface-container-low',
      !slot.isAvailable && 'cursor-not-allowed border-transparent bg-surface-container text-on-surface-variant/70'
    )}
  >
    <span className="data block text-sm font-semibold">{slot.startTime}</span>
    <span className="block text-xs">{slot.isAvailable ? 'Free' : UNAVAILABLE_LABELS[slot.reason]}</span>
  </button>
);

/**
 * Doctor, date and time in one control. `value` is { doctorId, date, startTime }; changing the
 * doctor or date clears the time. Bump `refreshKey` to re-check the slots after a conflict.
 */
export const SlotPicker = ({ value, onChange, errors = {}, refreshKey = 0 }) => {
  const { doctorId, date, startTime } = value;
  const doctors = useApi('doctors', doctorApi.list);
  const slots = useApi(doctorId && date ? ['slots', doctorId, date, refreshKey] : null, (options) =>
    doctorApi.getSlots(doctorId, date, options)
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Doctor"
          required
          placeholder={doctors.loading ? 'Loading doctors…' : 'Choose a doctor'}
          value={doctorId}
          error={errors.doctorId || doctors.error?.message}
          onChange={(event) => onChange({ doctorId: event.target.value, date, startTime: '' })}
          options={(doctors.data ?? []).map((doctor) => ({
            value: doctor._id,
            label: `${doctorName(doctor)}, ${doctor.departmentId?.name ?? 'Clinic'} (${money(doctor.consultationFee)})`,
          }))}
        />
        <Input
          label="Date"
          type="date"
          required
          min={todayISO()}
          value={date}
          error={errors.appointmentDate}
          onChange={(event) => onChange({ doctorId, date: event.target.value, startTime: '' })}
        />
      </div>

      {doctorId && date && (
        <div>
          <p className="mb-2 text-sm font-medium">
            Time <span className="text-error">*</span>
            {slots.data?.workingHours && (
              <span className="ml-2 font-normal text-on-surface-variant">Working hours {slots.data.workingHours}</span>
            )}
          </p>
          <AsyncContent request={slots} skeleton={<Skeleton className="h-28" />}>
            {(data) =>
              data.slots.some((slot) => slot.isAvailable) ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
                  {data.slots.map((slot) => (
                    <Slot
                      key={slot.startTime}
                      slot={slot}
                      isSelected={slot.startTime === startTime}
                      onSelect={(time) => onChange({ doctorId, date, startTime: time })}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="event_busy"
                  title={`No free times on ${formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' })}`}
                  description={data.message || 'Every slot is taken. Try another date or doctor.'}
                />
              )
            }
          </AsyncContent>
          {errors.startTime && <p className="mt-2 text-xs font-medium text-error">{errors.startTime}</p>}
        </div>
      )}
    </div>
  );
};
