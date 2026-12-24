import { adminApi } from '../../api/endpoints.js';
import { Card } from '../../components/ui/Card.jsx';
import { AsyncContent, Skeleton } from '../../components/ui/Feedback.jsx';
import { Icon } from '../../components/ui/Icon.jsx';
import { ROLE_INFO } from '../../constants/roles.js';
import { useApi } from '../../hooks/useApi.js';

const ROLE_ORDER = Object.keys(ROLE_INFO);

const Access = ({ permission, role }) => {
  if (permission.roles.includes(role)) {
    return (
      <span className="inline-flex text-tertiary">
        <Icon name="check_circle" />
        <span className="sr-only">Yes</span>
      </span>
    );
  }
  if (permission.own.includes(role)) return <span className="text-xs font-semibold text-secondary">Own only</span>;
  return (
    <span className="text-outline-variant">
      <span aria-hidden="true">–</span>
      <span className="sr-only">No</span>
    </span>
  );
};

/** What each role is for, and exactly what it may do. The table comes from the server's own rules. */
export const RoleGuide = () => {
  const permissions = useApi('permissions', adminApi.listPermissions);
  return (
    <div className="space-y-5">
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {ROLE_ORDER.map((role) => {
          const { label, icon, summary, limits } = ROLE_INFO[role];
          return (
            <li key={role} className="rounded-xl border border-surface-container-high bg-surface-container-lowest p-4 shadow-card">
              <p className="flex items-center gap-2 font-semibold text-primary">
                <Icon name={icon} />
                {label}
              </p>
              <p className="mt-2 text-sm">{summary}</p>
              <p className="mt-2 text-xs text-on-surface-variant">{limits}</p>
            </li>
          );
        })}
      </ul>
      <Card title="Permissions in detail" subtitle="Read directly from the rules the server enforces" icon="rule" flush>
        <AsyncContent request={permissions} skeleton={<Skeleton count={6} />}>
          {(items) => {
            const groups = [...new Set(items.map((item) => item.group))];
            return (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[44rem] text-left text-sm">
                  <thead>
                    <tr className="border-b border-surface-container-high bg-surface-container-low">
                      <th scope="col" className="section-label px-5 py-2.5">
                        Action
                      </th>
                      {ROLE_ORDER.map((role) => (
                        <th key={role} scope="col" className="section-label w-28 px-2 py-2.5 text-center">
                          {ROLE_INFO[role].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {groups.map((group) => (
                    <tbody key={group} className="divide-y divide-surface-container border-b border-surface-container-high">
                      <tr>
                        <th scope="rowgroup" colSpan={ROLE_ORDER.length + 1} className="px-5 pb-1 pt-4 font-semibold text-primary">
                          {group}
                        </th>
                      </tr>
                      {items
                        .filter((item) => item.group === group)
                        .map((permission) => (
                          <tr key={permission.key}>
                            <th scope="row" className="px-5 py-2 font-normal">
                              {permission.label}
                            </th>
                            {ROLE_ORDER.map((role) => (
                              <td key={role} className="px-2 py-2 text-center align-middle">
                                <Access permission={permission} role={role} />
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  ))}
                </table>
              </div>
            );
          }}
        </AsyncContent>
      </Card>
    </div>
  );
};
