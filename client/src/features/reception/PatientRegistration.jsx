import { useState } from 'react';
import { Link } from 'react-router-dom';
import { patientApi } from '../../api/endpoints.js';
import { Button, buttonClass } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { FormSection, Input, Select } from '../../components/ui/Form.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { useAction } from '../../hooks/useAction.js';
import { required, useForm } from '../../hooks/useForm.js';
import { useRequestId } from '../../hooks/useRequestId.js';
import { fullName, splitList, todayISO } from '../../utils/format.js';
import { BLOOD_GROUP_OPTIONS, GENDER_OPTIONS } from '../../constants/patient.js';
import { SignUpCode } from './SignUpCode.jsx';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  bloodGroup: 'Unknown',
  phone: '',
  email: '',
  street: '',
  city: '',
  state: '',
  postalCode: '',
  allergies: '',
  medicalHistory: '',
  emergencyName: '',
  emergencyRelationship: '',
  emergencyPhone: '',
  insuranceProvider: '',
  insurancePolicyNumber: '',
};

const toPatient = (values) => ({
  firstName: values.firstName,
  lastName: values.lastName,
  dateOfBirth: values.dateOfBirth,
  gender: values.gender,
  bloodGroup: values.bloodGroup,
  phone: values.phone,
  email: values.email,
  address: {
    street: values.street,
    city: values.city,
    state: values.state,
    postalCode: values.postalCode,
  },
  allergies: splitList(values.allergies),
  medicalHistory: splitList(values.medicalHistory),
  emergencyContact: {
    name: values.emergencyName,
    relationship: values.emergencyRelationship,
    phone: values.emergencyPhone,
  },
  insuranceProvider: values.insuranceProvider,
  insurancePolicyNumber: values.insurancePolicyNumber,
});

const Registered = ({ patient, onAnother }) => (
  <Card className="text-center">
    <p className="text-sm text-on-surface-variant">Registered</p>
    <p className="mt-1 text-xl font-semibold">{fullName(patient)}</p>
    <p className="data mt-3 inline-block rounded-lg bg-surface-container px-4 py-2 text-lg font-semibold text-primary">
      {patient.mrn}
    </p>
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      <Button variant="outline" onClick={onAnother}>
        Register another patient
      </Button>
      <SignUpCode patient={patient} />
      <Link to={`/receptionist/booking?patient=${patient._id}`} className={buttonClass()}>
        Book an appointment
      </Link>
    </div>
  </Card>
);

export const PatientRegistration = () => {
  const { bind, values, validate, showServerErrors, reset } = useForm(EMPTY_FORM);
  const { run, isBusy } = useAction();
  const { withId } = useRequestId();
  const [registered, setRegistered] = useState(null);
  const [problem, setProblem] = useState('');

  const onSubmit = (event) => {
    event.preventDefault();
    setProblem('');
    const isValid = validate({
      firstName: required('Enter the first name'),
      lastName: required('Enter the last name'),
      dateOfBirth: required('Enter the date of birth'),
      gender: required('Choose an option'),
      phone: required('Enter a phone number'),
    });
    if (!isValid) {
      setProblem('Some required details are missing. They are marked below.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    run(async () => setRegistered(await patientApi.create(withId(toPatient(values)))), {
      onError: (error) => {
        if (!showServerErrors(error)) setProblem(error.message);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      },
    });
  };

  if (registered) {
    return (
      <div className="mx-auto max-w-lg pt-6">
        <Registered
          patient={registered}
          onAnother={() => {
            reset();
            setRegistered(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Register a patient" description="A unique MRN is assigned when you save. * Required" />
      <Card>
        <form onSubmit={onSubmit} noValidate>
          {problem && <Alert className="mb-5">{problem}</Alert>}
          <FormSection title="Personal details">
            <Input label="First name" required className="sm:col-span-3" {...bind('firstName')} />
            <Input label="Last name" required className="sm:col-span-3" {...bind('lastName')} />
            <Input label="Date of birth" type="date" max={todayISO()} required className="sm:col-span-2" {...bind('dateOfBirth')} />
            <Select label="Gender" placeholder="Choose" options={GENDER_OPTIONS} required className="sm:col-span-2" {...bind('gender')} />
            <Select label="Blood group" options={BLOOD_GROUP_OPTIONS} className="sm:col-span-2" {...bind('bloodGroup')} />
          </FormSection>
          <FormSection title="Contact" description="The phone number is used to spot existing records.">
            <Input label="Phone" type="tel" required className="sm:col-span-3" {...bind('phone')} />
            <Input label="Email" type="email" className="sm:col-span-3" {...bind('email')} />
            <Input label="Street address" className="sm:col-span-6" {...bind('street')} />
            <Input label="City" className="sm:col-span-2" {...bind('city')} />
            <Input label="State" className="sm:col-span-2" {...bind('state')} />
            <Input label="Postal code" className="sm:col-span-2" {...bind('postalCode')} />
          </FormSection>
          <FormSection title="Safety" description="Shown to doctors as an alert during every visit.">
            <Input label="Allergies" hint="Separate with commas, e.g. Penicillin, Latex" className="sm:col-span-6" {...bind('allergies')} />
            <Input label="Known conditions" hint="Separate with commas, e.g. Asthma, Hypertension" className="sm:col-span-6" {...bind('medicalHistory')} />
          </FormSection>
          <FormSection title="Emergency contact">
            <Input label="Name" className="sm:col-span-2" {...bind('emergencyName')} />
            <Input label="Relationship" className="sm:col-span-2" {...bind('emergencyRelationship')} />
            <Input label="Phone" type="tel" className="sm:col-span-2" {...bind('emergencyPhone')} />
          </FormSection>
          <FormSection title="Insurance" description="Leave blank for self-pay.">
            <Input label="Provider" className="sm:col-span-3" {...bind('insuranceProvider')} />
            <Input label="Policy number" inputClassName="data" className="sm:col-span-3" {...bind('insurancePolicyNumber')} />
          </FormSection>
          <div className="flex justify-end gap-2 border-t border-surface-container pt-4">
            <Link to="/receptionist/dashboard" className={buttonClass({ variant: 'outline' })}>
              Cancel
            </Link>
            <Button type="submit" icon="person_add" isLoading={isBusy}>
              Register patient
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
