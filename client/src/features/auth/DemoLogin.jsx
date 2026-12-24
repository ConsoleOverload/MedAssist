import { Icon } from '../../components/ui/Icon.jsx';
import { ROLE_INFO } from '../../constants/roles.js';
import { DEMO_ACCOUNTS } from './demoAccounts.js';

/** Development only: one-click sign-in, with what each role is for. */
const DemoLogin = ({ onChoose, disabled }) => (
  <div className="mt-6 border-t border-surface-container pt-5">
    <p className="mb-2 text-sm font-medium">Try a demo account</p>
    <ul className="space-y-1.5">
      {DEMO_ACCOUNTS.map(({ role, name, email, password }) => (
        <li key={role}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChoose(email, password)}
            className="flex w-full items-start gap-3 rounded-lg border border-surface-container-high px-3 py-2 text-left transition-colors hover:bg-surface-container-low disabled:opacity-50"
          >
            <Icon name={ROLE_INFO[role].icon} className="mt-0.5 text-primary" />
            <span className="min-w-0 text-sm">
              <span className="font-semibold">{ROLE_INFO[role].label}</span>
              <span className="text-on-surface-variant">, {name}</span>
              <span className="block text-xs text-on-surface-variant">{ROLE_INFO[role].summary}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
    <p className="mt-2 text-xs text-on-surface-variant">Shown in development only.</p>
  </div>
);

export default DemoLogin;
