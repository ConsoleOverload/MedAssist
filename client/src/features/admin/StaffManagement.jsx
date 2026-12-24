import { useState } from 'react';
import { adminApi } from '../../api/endpoints.js';
import { Badge, StatusPill } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { ConfirmDialog } from '../../components/ui/Modal.jsx';
import { FilterTabs, PageHeader } from '../../components/ui/Page.jsx';
import { ROLE_LABELS, STAFF_ROLES } from '../../constants/roles.js';
import { ACCOUNT_STATUS } from '../../constants/status.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { formatDateTime } from '../../utils/format.js';
import { AddStaffModal } from './AddStaffModal.jsx';
import { RoleGuide } from './RoleGuide.jsx';

const ROLE_OPTIONS = STAFF_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));
const TABS = [
  { value: 'staff', label: 'Staff' },
  { value: 'patient', label: 'Patient accounts' },
  { value: 'roles', label: 'What each role can do' },
];

export const StaffManagement = () => {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState('staff');
  const [text, setText] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [deactivating, setDeactivating] = useState(null);
  const search = useDebounce(text.trim());
  const { run, isRunning, isBusy } = useAction({ independent: true });
  const { data, loading, error, reload } = useApi(
    tab === 'roles' ? null : ['users', tab, search, role, page],
    (options) => adminApi.listUsers({ type: tab, search, role, page, limit: 20 }, options)
  );

  const toggle = async (user) => {
    await run(() => adminApi.toggleUserStatus(user._id), {
      key: user._id,
      success: `${user.name} is now ${user.isActive ? 'deactivated' : 'active'}.`,
    });
    setDeactivating(null);
    reload();
  };

  return (
    <>
      <PageHeader
        title="Accounts and roles"
        description="Who can sign in, and what their role lets them do."
        actions={
          <Button icon="person_add" onClick={() => setIsAdding(true)}>
            Add staff member
          </Button>
        }
      />
      <div className="mb-3 flex">
        <FilterTabs
          label="Accounts and roles"
          options={TABS}
          value={tab}
          onChange={(value) => {
            setTab(value);
            setRole('');
            setPage(1);
          }}
        />
      </div>
      {tab === 'roles' ? (
        <RoleGuide />
      ) : (
        <Card flush>
          <div className="flex flex-wrap gap-3 border-b border-surface-container p-4">
            <Input
              aria-label="Search accounts"
              type="search"
              icon="search"
              placeholder="Name, email or phone"
              className="w-full sm:w-80"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setPage(1);
              }}
            />
            {tab === 'staff' && (
              <Select
                aria-label="Filter by role"
                placeholder="All roles"
                options={ROLE_OPTIONS}
                className="w-full sm:w-48"
                value={role}
                onChange={(event) => {
                  setRole(event.target.value);
                  setPage(1);
                }}
              />
            )}
          </div>
          <DataTable
            rows={data?.items}
            meta={data?.meta}
            onPageChange={setPage}
            loading={loading}
            error={error}
            onRetry={reload}
            empty={{ icon: 'person_search', title: 'No accounts match' }}
            columns={[
              {
                header: 'Name',
                render: (user) => (
                  <>
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-xs text-on-surface-variant">{user.email}</p>
                  </>
                ),
              },
              { header: 'Role', render: (user) => <Badge>{ROLE_LABELS[user.role]}</Badge> },
              {
                header: 'Details',
                render: (user) => {
                  if (user.doctorProfile) {
                    return (
                      <>
                        {user.doctorProfile.departmentId?.name}
                        <span className="data block text-xs text-on-surface-variant">{user.doctorProfile.licenseNumber}</span>
                      </>
                    );
                  }
                  return user.patientProfile ? <span className="data">{user.patientProfile.mrn}</span> : '—';
                },
              },
              { header: 'Last sign-in', render: (user) => (user.lastLogin ? formatDateTime(user.lastLogin) : 'Never') },
              {
                header: 'Status',
                render: (user) => <StatusPill map={ACCOUNT_STATUS} status={user.isActive ? 'active' : 'inactive'} />,
              },
              {
                align: 'right',
                render: (user) =>
                  user._id !== currentUser._id && (
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={isRunning(user._id)}
                      onClick={() => (user.isActive ? setDeactivating(user) : toggle(user))}
                    >
                      {user.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  ),
              },
            ]}
          />
        </Card>
      )}
      {isAdding && (
        <AddStaffModal
          onClose={() => setIsAdding(false)}
          onAdded={() => {
            setIsAdding(false);
            reload();
          }}
        />
      )}
      {deactivating && (
        <ConfirmDialog
          title={`Deactivate ${deactivating.name}?`}
          confirmLabel="Deactivate"
          tone="danger"
          isLoading={isBusy}
          onClose={() => setDeactivating(null)}
          onConfirm={() => toggle(deactivating)}
        >
          <p>They are signed out immediately and cannot sign in again. Their past records stay as they are.</p>
          <p>You can activate the account again at any time.</p>
        </ConfirmDialog>
      )}
    </>
  );
};
