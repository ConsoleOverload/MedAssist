import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button } from '../../components/ui/Button.jsx';
import { Alert } from '../../components/ui/Feedback.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { ROLE_HOME_PATHS, canVisit } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { required, useForm } from '../../hooks/useForm.js';
import { AuthLayout } from './AuthLayout.jsx';

const DemoLogin = import.meta.env.DEV ? lazy(() => import('./DemoLogin.jsx')) : null;

export const Login = () => {
  const { user, login, hasExpired } = useAuth();
  const location = useLocation();
  const form = useForm({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    document.title = 'Sign in · MedAssist';
  }, []);

  if (user) {
    const from = location.state?.from;
    const target = from && canVisit(user.role, from.pathname) ? from : ROLE_HOME_PATHS[user.role];
    return <Navigate to={target} replace />;
  }

  const signIn = async (email, password) => {
    setIsBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (failure) {
      setError(failure.message);
      setIsBusy(false);
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    const isValid = form.validate({
      email: required('Enter your email address'),
      password: required('Enter your password'),
    });
    if (isValid) signIn(form.values.email, form.values.password);
  };

  return (
    <AuthLayout
      title="Sign in"
      description="Use the email address registered with your clinic."
      footer={
        <>
          New patient?{' '}
          <Link to="/register" className="font-semibold text-secondary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {hasExpired && !error && (
          <Alert tone="attention">You were signed out because your session ended. Please sign in again.</Alert>
        )}
        {error && <Alert>{error}</Alert>}
        <Input label="Email address" type="email" autoComplete="username" {...form.bind('email')} />
        <Input label="Password" type="password" autoComplete="current-password" {...form.bind('password')} />
        <Button type="submit" size="lg" className="w-full" isLoading={isBusy}>
          Sign in
        </Button>
      </form>
      {DemoLogin && (
        <Suspense fallback={null}>
          <DemoLogin onChoose={signIn} disabled={isBusy} />
        </Suspense>
      )}
    </AuthLayout>
  );
};
