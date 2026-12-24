import { catalogApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { required, useForm } from '../../hooks/useForm.js';

export const DepartmentFormModal = ({ onClose, onSaved }) => {
  const { bind, values, validate, showServerErrors } = useForm({ name: '', code: '', description: '' });
  const { run, isBusy } = useAction();

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!validate({ name: required('Enter a name'), code: required('Enter a short code') })) return;
    const isDone = await run(() => catalogApi.createDepartment(values), {
      success: `${values.name} added.`,
      onError: showServerErrors,
    });
    if (isDone) onSaved();
  };

  return (
    <Modal
      title="Add a department"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="department-form" isLoading={isBusy}>
            Add department
          </Button>
        </>
      }
    >
      <form id="department-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Name" placeholder="e.g. Neurology" required {...bind('name')} />
        <Input label="Code" placeholder="e.g. NEUR" inputClassName="data uppercase" required {...bind('code')} />
        <Input label="Description" {...bind('description')} />
      </form>
    </Modal>
  );
};
