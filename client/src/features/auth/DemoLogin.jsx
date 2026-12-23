import { Button } from '../../components/ui/index.js';
import { ROLE_LABELS } from '../../constants/roles.js';
import { DEMO_ACCOUNTS } from './demoAccounts.js';

/** Development only. */
const DemoLogin = ({ onChoose, disabled }) => (
  <div className="mt-6 border-t border-surface-container pt-5">
    <p className="mb-2 text-sm text-on-surface-variant">Demo accounts (development only)</p>
    <div className="flex flex-wrap gap-2">
      {DEMO_ACCOUNTS.map((account) => (
        <Button
          key={account.role}
          variant="tonal"
          size="sm"
          disabled={disabled}
          onClick={() => onChoose(account.email, account.password)}
        >
          {ROLE_LABELS[account.role]}
        </Button>
      ))}
    </div>
  </div>
);

export default DemoLogin;
