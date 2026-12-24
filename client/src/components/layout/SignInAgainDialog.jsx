import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { publish } from '../../utils/refreshBus.js';
import { Button } from '../ui/Button.jsx';
import { Alert } from '../ui/Feedback.jsx';
import { Input } from '../ui/Form.jsx';
import { Modal } from '../ui/Modal.jsx';

/**
 * Shown over the page when a session ends, so that unfinished work underneath is kept. The page is
 * fully covered, because nobody may be at the desk when this appears.
 */
export const SignInAgainDialog = () => {
  const { user, login, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setIsBusy(true);
    setError('');
    try {
      await login(user.email, password);
      publish('*'); // reload anything that failed to load in the meantime
    } catch (failure) {
      setError(failure.message);
      setIsBusy(false);
    }
  };

  return (
    <Modal
      title="Please sign in again"
      subtitle="Your session ended. Your unfinished work is still here."
      size="sm"
      isOpaque
      onClose={null}
      footer={
        <>
          <Button variant="ghost" onClick={logout} disabled={isBusy}>
            Sign out and discard
          </Button>
          <Button type="submit" form="sign-in-again" isLoading={isBusy}>
            Continue
          </Button>
        </>
      }
    >
      <form id="sign-in-again" onSubmit={onSubmit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Input label="Email address" type="email" autoComplete="username" value={user.email} readOnly />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          data-autofocus
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </form>
    </Modal>
  );
};
