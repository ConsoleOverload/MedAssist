import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useAction.js';
import { required, useForm } from '../../hooks/useForm.js';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Form.jsx';
import { Modal } from '../ui/Modal.jsx';

export const ChangePasswordDialog = ({ onClose }) => {
  const { user, changePassword } = useAuth();
  const { bind, values, validate, showServerErrors } = useForm({ currentPassword: '', newPassword: '', repeated: '' });
  const { run, isBusy } = useAction();

  const onSubmit = async (event) => {
    event.preventDefault();
    const isValid = validate({
      currentPassword: required('Enter your current password'),
      newPassword: (value) => (value.length >= 8 ? null : 'Use at least 8 characters'),
      repeated: (value, all) => (value === all.newPassword ? null : 'The two new passwords are not the same'),
    });
    if (!isValid) return;

    const { currentPassword, newPassword } = values;
    const isDone = await run(() => changePassword({ currentPassword, newPassword }), {
      success: 'Password changed. Your other devices were signed out.',
      onError: showServerErrors,
    });
    if (isDone) onClose();
  };

  return (
    <Modal
      title="Change password"
      subtitle="You stay signed in here. Every other device is signed out."
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isBusy}>
            Cancel
          </Button>
          <Button type="submit" form="password-form" isLoading={isBusy}>
            Change password
          </Button>
        </>
      }
    >
      <form id="password-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {/* Tells password managers which account this is for. */}
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          data-autofocus
          required
          {...bind('currentPassword')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          maxLength={72}
          required
          {...bind('newPassword')}
        />
        <Input
          label="New password again"
          type="password"
          autoComplete="new-password"
          maxLength={72}
          required
          {...bind('repeated')}
        />
      </form>
    </Modal>
  );
};
