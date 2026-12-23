import { useNavigate } from 'react-router-dom';
import { ROLE_HOME_PATHS, ROLE_LABELS } from '../../constants/roles.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useAction.js';
import { DEMO_ACCOUNTS } from './demoAccounts.js';

/** Development only: jumps between the five demo accounts. */
const RoleSwitcher = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const { run, isBusy } = useAction();

  const switchTo = (role) => {
    const { email, password } = DEMO_ACCOUNTS.find((account) => account.role === role);
    run(async () => {
      await login(email, password);
      navigate(ROLE_HOME_PATHS[role]);
    });
  };

  return (
    <label className="block text-xs text-inverse-on-surface/70">
      Demo: sign in as someone else
      <select
        className="mt-1 h-9 w-full rounded-lg border border-inverse-on-surface/20 bg-inverse-surface px-2 text-sm text-inverse-on-surface"
        value={user.role}
        disabled={isBusy}
        onChange={(event) => switchTo(event.target.value)}
      >
        {DEMO_ACCOUNTS.map(({ role, name }) => (
          <option key={role} value={role}>
            {ROLE_LABELS[role]}: {name}
          </option>
        ))}
      </select>
    </label>
  );
};

export default RoleSwitcher;
