import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CLINIC } from '../../constants/clinic.js';
import { Button } from '../ui/Button.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Modal } from '../ui/Modal.jsx';

const Letterhead = ({ documentTitle, aside }) => (
  <header className="mb-5 flex items-start justify-between gap-6 border-b-2 border-primary pb-4">
    <div>
      <p className="flex items-center gap-2 text-lg font-semibold text-primary">
        <Icon name="local_hospital" />
        {CLINIC.name}
      </p>
      <p className="text-xs text-on-surface-variant">
        {CLINIC.address} · {CLINIC.phone}
      </p>
      <h1 className="mt-3 text-base font-semibold">{documentTitle}</h1>
    </div>
    <div className="text-right text-xs">{aside}</div>
  </header>
);

/** Label and value pairs under the letterhead. `mono` is for MRNs and other identifiers. */
export const DocumentFacts = ({ facts }) => (
  <dl className="mb-5 grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-surface-container-high bg-surface-container-low p-4 sm:grid-cols-4 print:grid-cols-4">
    {facts.map(({ label, value, mono }) => (
      <div key={label} className="min-w-0">
        <dt className="text-xs text-on-surface-variant">{label}</dt>
        <dd className={mono ? 'data break-words text-sm font-semibold' : 'break-words text-sm font-semibold'}>
          {value || '—'}
        </dd>
      </div>
    ))}
  </dl>
);

export const SignatureLine = ({ name, role }) => (
  <div className="w-52 text-center text-xs">
    <div className="mb-1 h-8 border-b border-on-surface" />
    <p className="font-semibold">{name}</p>
    <p className="text-on-surface-variant">{role}</p>
  </div>
);

/**
 * Previews a clinic document and prints only that document. The browser's print window also
 * offers "Save as PDF". See the print rules in styles/index.css.
 */
export const PrintModal = ({ title, documentTitle, aside, onClose, autoPrint = false, children }) => {
  useEffect(() => {
    if (!autoPrint) return undefined;
    const timer = setTimeout(() => window.print(), 300); // once the document is on the page
    return () => clearTimeout(timer);
  }, [autoPrint]);

  const document_ = (
    <article className="bg-surface-container-lowest text-sm text-on-surface">
      <Letterhead documentTitle={documentTitle} aside={aside} />
      {children}
    </article>
  );

  return (
    <>
      <Modal
        title={title}
        size="lg"
        onClose={onClose}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button icon="print" onClick={() => window.print()}>
              Print or save as PDF
            </Button>
          </>
        }
      >
        {document_}
      </Modal>
      {createPortal(<div className="print-document">{document_}</div>, document.body)}
    </>
  );
};
