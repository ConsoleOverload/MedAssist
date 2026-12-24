import clsx from 'clsx';
import { LAB_FLAG } from '../../constants/status.js';
import { StatusPill } from '../ui/Badge.jsx';

/** Test results with their flags. Used on screen and on the printed report. */
export const LabResultsTable = ({ results = [] }) => (
  <div className="overflow-x-auto rounded-lg border border-surface-container-high">
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="bg-surface-container-low">
          {['Test', 'Result', 'Reference range', 'Flag'].map((heading) => (
            <th key={heading} scope="col" className="section-label px-3 py-2">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-surface-container">
        {results.map((result, index) => (
          <tr key={result._id ?? index} className={clsx(result.flag === 'critical' && 'bg-error-container/40')}>
            <th scope="row" className="px-3 py-2 font-medium">
              {result.parameter}
            </th>
            <td className={clsx('data whitespace-nowrap px-3 py-2', result.flag !== 'normal' && 'font-semibold')}>
              {result.value} <span className="text-xs text-on-surface-variant">{result.unit}</span>
            </td>
            <td className="data whitespace-nowrap px-3 py-2 text-on-surface-variant">
              {result.referenceRange || '—'}
            </td>
            <td className="px-3 py-2">
              <StatusPill map={LAB_FLAG} status={result.flag} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
