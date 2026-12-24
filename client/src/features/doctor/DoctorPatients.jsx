import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { patientApi } from '../../api/endpoints.js';
import { AllergyTags, PatientCell } from '../../components/shared/PatientIdentity.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { Input } from '../../components/ui/Form.jsx';
import { PageHeader } from '../../components/ui/Page.jsx';
import { useApi } from '../../hooks/useApi.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { formatDay } from '../../utils/format.js';
import { PatientTimelineDrawer } from './PatientTimelineDrawer.jsx';

export const DoctorPatients = () => {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounce(text.trim());

  const { data, loading, error, reload } = useApi(['patients', search, page], (options) =>
    patientApi.list({ search, page, limit: 20 }, options)
  );
  // ?patient=ID opens that history, so the search box in the header can link here.
  const openId = params.get('patient');
  const openPatient = useApi(openId ? ['patient', openId] : null, (options) => patientApi.getById(openId, options));

  return (
    <>
      <PageHeader title="Patients" description="Find a patient and see their full history." />
      <Card flush>
        <div className="border-b border-surface-container p-4">
          <Input
            aria-label="Search patients"
            type="search"
            icon="search"
            placeholder="Name, MRN or phone"
            className="max-w-md"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <DataTable
          rows={data?.items}
          meta={data?.meta}
          onPageChange={setPage}
          loading={loading}
          error={error}
          onRetry={reload}
          empty={{ icon: 'person_search', title: search ? `No patient matches "${search}"` : 'No patients yet' }}
          columns={[
            { header: 'Patient', render: (patient) => <PatientCell patient={patient} /> },
            { header: 'Date of birth', render: (patient) => <span className="data">{formatDay(patient.dateOfBirth)}</span> },
            { header: 'Phone', render: (patient) => <span className="data">{patient.phone}</span> },
            { header: 'Blood', render: (patient) => <span className="data">{patient.bloodGroup}</span> },
            { header: 'Allergies', render: (patient) => <AllergyTags allergies={patient.allergies} className="max-md:justify-end" /> },
            {
              align: 'right',
              render: (patient) => (
                <Button variant="outline" size="sm" icon="history" onClick={() => setParams({ patient: patient._id })}>
                  History
                </Button>
              ),
            },
          ]}
        />
      </Card>
      {openPatient.data && <PatientTimelineDrawer patient={openPatient.data} onClose={() => setParams({})} />}
    </>
  );
};
