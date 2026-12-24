import { catalogApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Form.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { required, useForm } from '../../hooks/useForm.js';
import { CURRENCY_SYMBOL } from '../../constants/clinic.js';

export const SERVICE_CATEGORY_LABELS = {
  consultation: 'Consultation',
  procedure: 'Procedure',
  lab: 'Laboratory',
  imaging: 'Imaging',
  nursing: 'Nursing',
  therapy: 'Therapy',
};
const CATEGORY_OPTIONS = Object.entries(SERVICE_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));

/** Adds a service, or edits one when `service` is given. */
export const ServiceFormModal = ({ service, departments, onClose, onSaved }) => {
  const { bind, values, validate, showServerErrors } = useForm({
    name: service?.name ?? '',
    code: service?.code ?? '',
    departmentId: service?.departmentId?._id ?? '',
    category: service?.category ?? 'consultation',
    fee: service?.fee ?? '',
    durationMinutes: service?.durationMinutes ?? 30,
  });
  const { run, isBusy } = useAction();

  const onSubmit = async (event) => {
    event.preventDefault();
    const isValid = validate({
      name: required('Enter a name'),
      code: required('Enter a code'),
      departmentId: required('Choose a department'),
      fee: required('Enter the fee'),
    });
    if (!isValid) return;
    const isDone = await run(
      () => (service ? catalogApi.updateService(service._id, values) : catalogApi.createService(values)),
      { success: service ? 'Service updated.' : 'Service added.', onError: showServerErrors }
    );
    if (isDone) onSaved();
  };

  return (
    <Modal
      title={service ? 'Edit service' : 'Add a service'}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="service-form" isLoading={isBusy}>
            {service ? 'Save changes' : 'Add service'}
          </Button>
        </>
      }
    >
      <form id="service-form" onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" required className="sm:col-span-2" {...bind('name')} />
        <Input label="Code" required inputClassName="data uppercase" {...bind('code')} />
        <Select
          label="Department"
          required
          placeholder="Choose a department"
          options={departments.map((item) => ({ value: item._id, label: item.name }))}
          {...bind('departmentId')}
        />
        <Select label="Type" options={CATEGORY_OPTIONS} {...bind('category')} />
        <Input label={`Fee (${CURRENCY_SYMBOL})`} type="number" min="0" step="0.01" required {...bind('fee')} />
        <Input label="Duration (minutes)" type="number" min="5" {...bind('durationMinutes')} />
      </form>
    </Modal>
  );
};
