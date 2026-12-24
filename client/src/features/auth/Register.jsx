import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { ROLE_HOME_PATHS } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { required, useForm } from '../../hooks/useForm.js';
import { todayISO } from '../../utils/format.js';
import { GENDER_OPTIONS } from '../../constants/patient.js';
import { AuthLayout } from './AuthLayout.jsx';

const Register = () => {
  const { user, register } = useAuth();
  const form = useForm({ name: '', email: '', phone: '', dateOfBirth: '', gender: '', password: '', signUpCode: '' });
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    document.title = 'Create an account · MedAssist';
  }, []);

  if (user) return <Navigate to={ROLE_HOME_PATHS[user.role]} replace />;

  const onSubmit = async (event) => {
    event.preventDefault();
    const isValid = form.validate({
      name: required('Enter your full name'),
      email: required('Enter your email address'),
      phone: required('Enter your phone number'),
      dateOfBirth: required('Enter your date of birth'),
      gender: required('Choose an option'),
      password: (value) => (value.length >= 8 ? null : 'Use at least 8 characters'),
    });
    if (!isValid) return;

    setIsBusy(true);
    setError('');
    try {
      await register(form.values);
    } catch (failure) {
      if (!form.showServerErrors(failure)) setError(failure.message);
      setIsBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your patient account"
      description="Book visits, and see your prescriptions, lab reports and bills."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-secondary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Input label="Full name" autoComplete="name" required {...form.bind('name')} />
        <Input label="Email address" type="email" autoComplete="email" required {...form.bind('email')} />
        <Input label="Phone number" type="tel" autoComplete="tel" required {...form.bind('phone')} />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Date of birth"
            type="date"
            max={todayISO()}
            autoComplete="bday"
            required
            {...form.bind('dateOfBirth')}
          />
          <Select label="Gender" placeholder="Choose" options={GENDER_OPTIONS} required {...form.bind('gender')} />
        </div>
        <Input
          label="Sign-up code (optional)"
          hint="Only if the front desk gave you one. It connects your existing records."
          autoComplete="off"
          inputClassName="data uppercase"
          {...form.bind('signUpCode')}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          required
          {...form.bind('password')}
        />
        <Button type="submit" size="lg" className="w-full" isLoading={isBusy}>
          Create account
        </Button>
        <p className="text-xs text-on-surface-variant">Clinic staff: your administrator creates your account.</p>
      </form>
    </AuthLayout>
  );
};

export default Register;
