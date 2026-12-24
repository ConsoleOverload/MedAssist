import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { appointmentApi, catalogApi, patientApi } from '../../api/endpoints.js';
import { PatientPicker } from '../../components/shared/PatientPicker.jsx';
import { SlotPicker } from '../../components/shared/SlotPicker.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { useRequestId } from '../../hooks/useRequestId.js';
import { formatDay, fullName, money, todayISO } from '../../utils/format.js';
import { SignUpCode } from './SignUpCode.jsx';

export const AppointmentBooking = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { run, isBusy } = useAction();
  const { withId } = useRequestId();

  // The chosen patient lives in the address (?patient=ID), so search and registration can link here.
  const patientId = params.get('patient');
  const patient = useApi(patientId ? ['patient', patientId] : null, (options) =>
    patientApi.getById(patientId, options)
  );
  const services = useApi('services', catalogApi.listServices);

  const [slot, setSlot] = useState({ doctorId: '', date: todayISO(), startTime: '' });
  const [serviceId, setServiceId] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [refreshKey, setRefreshKey] = useState(0);

  const choosePatient = (next) => {
    setParams(next ? { patient: next._id } : {}, { replace: true });
    setErrors((previous) => ({ ...previous, patient: null }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const found = {
      patient: patient.data ? null : 'Search for the patient first',
      doctorId: slot.doctorId ? null : 'Choose a doctor',
      startTime: slot.startTime || !slot.doctorId ? null : 'Choose a time',
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    const isDone = await run(
      () =>
        appointmentApi.book(
          withId({
            patientId,
            doctorId: slot.doctorId,
            appointmentDate: slot.date,
            startTime: slot.startTime,
            serviceId,
            reason,
          })
        ),
      {
        success: (visit) =>
          `Booked ${fullName(patient.data)} for ${formatDay(slot.date)} at ${slot.startTime} (${visit.appointmentNumber}).`,
        onError: (error) => {
          if (error.status === 409) {
            // Someone took the slot: show what is still free.
            setSlot((previous) => ({ ...previous, startTime: '' }));
            setRefreshKey((key) => key + 1);
          }
          return false;
        },
      }
    );
    if (isDone) navigate('/receptionist/dashboard');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Book an appointment" description="Only times that are really free can be chosen." />
      <Card>
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <PatientPicker value={patient.data ?? null} error={errors.patient || patient.error?.message} onChange={choosePatient} />
          {patient.data && !patient.data.userId && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-on-surface-variant">This patient has no online account yet.</p>
              <SignUpCode patient={patient.data} />
            </div>
          )}
          <SlotPicker
            value={slot}
            errors={errors}
            refreshKey={refreshKey}
            onChange={(next) => {
              setSlot(next);
              setErrors((previous) => ({ patient: previous.patient }));
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Service"
              placeholder="Not specified"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              options={(services.data ?? []).map((service) => ({
                value: service._id,
                label: `${service.name} (${money(service.fee)})`,
              }))}
            />
            <Input
              label="Reason for visit"
              placeholder="e.g. Blood pressure check"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-surface-container pt-4">
            <Button variant="outline" onClick={() => navigate('/receptionist/dashboard')}>
              Cancel
            </Button>
            <Button type="submit" icon="event_available" isLoading={isBusy}>
              {slot.startTime ? `Book ${slot.startTime}` : 'Book appointment'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
