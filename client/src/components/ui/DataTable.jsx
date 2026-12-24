import clsx from 'clsx';
import { Button } from './Button.jsx';
import { EmptyState, ErrorState, Skeleton } from './Feedback.jsx';

export const Pagination = ({ meta, onChange }) => {
  if (!meta || meta.pages <= 1) return null;
  const { page, pages, total } = meta;
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-between gap-3 border-t border-surface-container px-4 py-3 text-sm"
    >
      <span className="text-on-surface-variant">
        Page {page} of {pages} ({total.toLocaleString()} records)
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
};

/**
 * A table on larger screens and a list of cards on phones, with loading, empty and error states.
 *
 * columns: [{ header, render(row), align?: 'right', className? }]. The first column is the
 * heading of each phone card. Leave `header` empty for a column of buttons.
 */
export const DataTable = ({ columns, rows, loading, error, onRetry, empty, meta, onPageChange, rowClass }) => {
  if (loading) {
    return (
      <div className="p-4" role="status" aria-label="Loading">
        <Skeleton count={5} className="h-11" />
      </div>
    );
  }
  if (!rows) return <ErrorState error={error} onRetry={onRetry} />;
  if (rows.length === 0) return <EmptyState {...empty} />;

  const [lead, ...rest] = columns;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-surface-container-high bg-surface-container-low">
              {columns.map((column, index) => (
                <th
                  key={column.header || index}
                  scope="col"
                  className={clsx('section-label whitespace-nowrap px-4 py-2.5', column.align === 'right' && 'text-right')}
                >
                  {column.header || <span className="sr-only">Actions</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container">
            {rows.map((row) => (
              <tr key={row._id} className={clsx('hover:bg-surface-container-low/60', rowClass?.(row))}>
                {columns.map((column, index) => (
                  <td
                    key={column.header || index}
                    className={clsx('px-4 py-2.5 align-middle', column.align === 'right' && 'text-right', column.className)}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-surface-container md:hidden">
        {rows.map((row) => (
          <li key={row._id} className={clsx('space-y-2 px-4 py-3.5', rowClass?.(row))}>
            <div>{lead.render(row)}</div>
            {rest.map((column, index) => {
              const content = column.render(row);
              if (!content) return null;
              return column.header ? (
                <div key={column.header} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="shrink-0 text-xs text-on-surface-variant">{column.header}</span>
                  <div className="min-w-0 text-right">{content}</div>
                </div>
              ) : (
                <div key={index} className="pt-1">
                  {content}
                </div>
              );
            })}
          </li>
        ))}
      </ul>

      <Pagination meta={meta} onChange={onPageChange} />
    </>
  );
};
