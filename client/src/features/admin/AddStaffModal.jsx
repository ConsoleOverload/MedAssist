import { useState } from 'react';
import { adminApi, catalogApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ROLES } from '../../constants/roles.js';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { required, useForm } from '../../hooks/useForm.js';
import { splitList } from '../../utils/format.js';
import { RolePicker } from './RolePicker.jsx';
import { CURRENCY_SYMBOL } from '../../constants/clinic.js';

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: '',
  phone: '',
  departmentId: '',
  licenseNumber: '',
  specialties: '',
  consultationFee: '100',
  roomNumber: '',
};

export const AddStaffModal = ({ onClose, onAdded }) => {
  const { bind, values, errors, setValue, validate, showServerErrors } = useForm(EMPTY_FORM);
  const departments = useApi('departments', catalogApi.listDepartments);
  const { run, isBusy } = useAction();
  const [problem, setProblem] = useState('');
  const isDoctor = values.role === ROLES.DOCTOR;

  const onSubmit = async (event) => {
    event.preventDefault();
    setProblem('');
    const isValid = validate({
      name: required('Enter the full name'),
      email: required('Enter an email address'),
      password: (value) => (value.length >= 8 ? null : 'Use at least 8 characters'),
      role: required('Choose a role'),
      ...(isDoctor && {
        departmentId: required('Choose a department'),
        licenseNumber: required('Enter the license number'),
      }),
    });
    if (!isValid) return;

    const { name, email, password, role, phone, specialties, ...doctorDetails } = values;
    const isDone = await run(
      () =>
        adminApi.createStaff({
          name,
          email,
          password,
          role,
          phone,
          ...(isDoctor && { ...doctorDetails, specialties: splitList(specialties) }),
        }),
      {
        success: `${name} can now sign in.`,
        onError: (error) => {
          if (!showServerErrors(error)) setProblem(error.message);
          return true;
        },
      }
    );
    if (isDone) onAdded();
  };

  return (
    <Modal
      title="Add a staff member"
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="staff-form" isLoading={isBusy}>
            Create account
          </Button>
        </>
      }
    >
      <form id="staff-form" onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        {problem && <Alert className="sm:col-span-2">{problem}</Alert>}
        <div className="sm:col-span-2">
          <RolePicker value={values.role} error={errors.role} onChange={(role) => setValue('role', role)} />
        </div>
        <Input label="Full name" required {...bind('name')} />
        <Input label="Email address" type="email" autoComplete="off" required {...bind('email')} />
        <Input
          label="Temporary password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          required
          {...bind('password')}
        />
        <Input label="Phone" type="tel" {...bind('phone')} />
        {isDoctor && (
          <fieldset className="grid gap-4 border-t border-surface-container pt-4 sm:col-span-2 sm:grid-cols-2">
            <legend className="sr-only">Doctor details</legend>
            <Select
              label="Department"
              required
              placeholder={departments.loading ? 'Loading…' : 'Choose a department'}
              options={(departments.data ?? []).map((item) => ({ value: item._id, label: item.name }))}
              {...bind('departmentId')}
            />
            <Input label="License number" inputClassName="data" required {...bind('licenseNumber')} />
            <Input label="Specialties" hint="Separate with commas" {...bind('specialties')} />
            <Input label="Room" placeholder="e.g. Suite 201" {...bind('roomNumber')} />
            <Input label={`Consultation fee (${CURRENCY_SYMBOL})`} type="number" min="0" {...bind('consultationFee')} />
          </fieldset>
        )}
      </form>
    </Modal>
  );
};
