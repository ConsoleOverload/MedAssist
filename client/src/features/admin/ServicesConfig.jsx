import { useState } from 'react';
import { catalogApi } from '../../api/endpoints.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { AsyncContent, EmptyState } from '../../components/ui/Feedback.jsx';
import { ConfirmDialog } from '../../components/ui/Modal.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { money } from '../../utils/format.js';
import { DepartmentFormModal } from './DepartmentFormModal.jsx';
import { SERVICE_CATEGORY_LABELS, ServiceFormModal } from './ServiceFormModal.jsx';

export const ServicesConfig = () => {
  const departments = useApi('departments', catalogApi.listDepartments);
  const services = useApi('services', catalogApi.listServices);
  const [dialog, setDialog] = useState(null); // { type: 'department' | 'service' | 'remove', service }
  const { run, isBusy } = useAction();

  const finish = (request) => () => {
    setDialog(null);
    request.reload();
  };

  return (
    <>
      <PageHeader
        title="Services and fees"
        description="The price list used for booking and billing."
        actions={
          <>
            <Button variant="outline" icon="domain_add" onClick={() => setDialog({ type: 'department' })}>
              Add department
            </Button>
            <Button icon="add" disabled={!departments.data} onClick={() => setDialog({ type: 'service' })}>
              Add service
            </Button>
          </>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card title="Fee schedule" icon="sell" flush>
          <DataTable
            rows={services.data}
            loading={services.loading}
            error={services.error}
            onRetry={services.reload}
            empty={{ icon: 'sell', title: 'No services yet', description: 'Add your first consultation or procedure.' }}
            columns={[
              {
                header: 'Service',
                render: (service) => (
                  <>
                    <p className="font-semibold">{service.name}</p>
                    <p className="data text-xs text-on-surface-variant">{service.code}</p>
                  </>
                ),
              },
              { header: 'Department', render: (service) => service.departmentId?.name ?? '—' },
              { header: 'Type', render: (service) => <Badge>{SERVICE_CATEGORY_LABELS[service.category]}</Badge> },
              { header: 'Duration', render: (service) => `${service.durationMinutes} min` },
              { header: 'Fee', align: 'right', className: 'data font-semibold', render: (service) => money(service.fee) },
              {
                align: 'right',
                render: (service) => (
                  <div className="flex gap-2 md:justify-end">
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ type: 'remove', service })}>
                      Remove
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!departments.data}
                      onClick={() => setDialog({ type: 'service', service })}
                    >
                      Edit
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
        <Card title="Departments" icon="domain" flush>
          <AsyncContent request={departments}>
            {(items) =>
              items.length === 0 ? (
                <EmptyState icon="domain" title="No departments yet" />
              ) : (
                <ul className="divide-y divide-surface-container">
                  {items.map((department) => (
                    <li key={department._id} className="px-5 py-3">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{department.name}</span>
                        <span className="data text-xs text-on-surface-variant">{department.code}</span>
                      </p>
                      {department.description && (
                        <p className="text-xs text-on-surface-variant">{department.description}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )
            }
          </AsyncContent>
        </Card>
      </div>

      {dialog?.type === 'department' && (
        <DepartmentFormModal onClose={() => setDialog(null)} onSaved={finish(departments)} />
      )}
      {dialog?.type === 'service' && (
        <ServiceFormModal
          service={dialog.service}
          departments={departments.data}
          onClose={() => setDialog(null)}
          onSaved={finish(services)}
        />
      )}
      {dialog?.type === 'remove' && (
        <ConfirmDialog
          title="Remove this service?"
          confirmLabel="Remove service"
          tone="danger"
          isLoading={isBusy}
          onClose={() => setDialog(null)}
          onConfirm={() =>
            run(() => catalogApi.removeService(dialog.service._id), { success: 'Service removed.' }).then(
              (isDone) => isDone && finish(services)()
            )
          }
        >
          <p className="font-semibold text-on-surface">{dialog.service.name}</p>
          <p>It can no longer be chosen for new bookings or invoices. Existing ones do not change.</p>
        </ConfirmDialog>
      )}
    </>
  );
};
