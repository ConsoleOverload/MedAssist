import { useState } from 'react';
import { patientApi } from '../../api/endpoints.js';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { formatDate, formatDay, fullName } from '../../utils/format.js';

/**
 * Lets a patient who was registered here see their records online. The code links their account to
 * this record, so their history is never split in two.
 */
export const SignUpCode = ({ patient }) => {
  const { run, isBusy } = useAction();
  const [issued, setIssued] = useState(null);

  return (
    <>
      <Button
        variant="outline"
        icon="key"
        isLoading={isBusy}
        onClick={() => run(async () => setIssued(await patientApi.createSignUpCode(patient._id)))}
      >
        Give online access
      </Button>
      {issued && (
        <Modal
          title="Sign-up code"
          subtitle={`${fullName(patient)}, born ${formatDay(patient.dateOfBirth)}`}
          size="sm"
          onClose={() => setIssued(null)}
          footer={<Button onClick={() => setIssued(null)}>Done</Button>}
        >
          <p className="data rounded-lg bg-surface-container-low py-4 text-center text-2xl font-semibold text-primary">
            {issued.code}
          </p>
          <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm">
            <li>Check the patient&apos;s identity before you hand this over.</li>
            <li>They choose &quot;Create an account&quot; on the sign-in page and enter this code.</li>
            <li>Their date of birth must match the one above.</li>
          </ol>
          <p className="mt-4 text-sm text-on-surface-variant">
            Works once, until {formatDate(issued.expiresAt)}. A new code replaces this one.
          </p>
        </Modal>
      )}
    </>
  );
};
