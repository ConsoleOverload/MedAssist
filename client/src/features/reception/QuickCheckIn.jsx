import { useState } from 'react';
import { Link } from 'react-router-dom';
import { appointmentApi, doctorApi } from '../../api/endpoints.js';
import { PatientPicker } from '../../components/shared/PatientPicker.jsx';
import { Button, buttonClass } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { useRequestId } from '../../hooks/useRequestId.js';
import { doctorName, fullName, todayISO } from '../../utils/format.js';

/** Registers a walk-in: books today's visit, checks the patient in and assigns a token. */
export const QuickCheckIn = ({ onCheckedIn }) => {
  const doctors = useApi('doctors', doctorApi.list);
  const { run, isBusy } = useAction();
  const { withId, done } = useRequestId();
  const [patient, setPatient] = useState(null);
  const [doctorId, setDoctorId] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});

  const onSubmit = async (event) => {
    event.preventDefault();
    const found = {
      patient: patient ? null : 'Search for the patient first',
      doctorId: doctorId ? null : 'Choose a doctor',
    };
    setErrors(found);
    if (found.patient || found.doctorId) return;

    const isDone = await run(
      () =>
        appointmentApi.book(
          withId({
            patientId: patient._id,
            doctorId,
            appointmentDate: todayISO(),
            reason: reason || 'Walk-in consultation',
            status: 'arrived',
          })
        ),
      { success: (visit) => `${fullName(patient)} is checked in. Token ${visit.queueNumber}.` }
    );
    if (isDone) {
      done();
      setPatient(null);
      setReason('');
      onCheckedIn();
    }
  };

  return (
    <Card
      title="Check in a walk-in"
      subtitle="Assigns a token and tells the doctor straight away"
      icon="how_to_reg"
      action={
        <Link to="/receptionist/booking" className={buttonClass({ variant: 'outline', size: 'sm' })}>
          Book for later
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-[1.4fr_1.2fr_1fr_auto]">
        <PatientPicker
          value={patient}
          error={errors.patient}
          onChange={(next) => {
            setPatient(next);
            setErrors((previous) => ({ ...previous, patient: null }));
          }}
        />
        <Select
          label="Doctor"
          required
          placeholder={doctors.loading ? 'Loading doctors…' : 'Choose a doctor'}
          value={doctorId}
          error={errors.doctorId || doctors.error?.message}
          onChange={(event) => {
            setDoctorId(event.target.value);
            setErrors((previous) => ({ ...previous, doctorId: null }));
          }}
          options={(doctors.data ?? []).map((doctor) => ({
            value: doctor._id,
            label: `${doctorName(doctor)}, ${doctor.departmentId?.name ?? 'Clinic'}`,
          }))}
        />
        <Input
          label="Reason"
          placeholder="e.g. Cough and fever"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <Button type="submit" icon="how_to_reg" isLoading={isBusy} className="md:mt-6">
          Check in
        </Button>
      </form>
    </Card>
  );
};
