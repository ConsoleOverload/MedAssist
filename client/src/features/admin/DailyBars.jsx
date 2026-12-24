import clsx from 'clsx';
import { useState } from 'react';
import { formatDay } from '../../utils/format.js';

const SHORT_DAY = { day: 'numeric', month: 'short' };
const LONG_DAY = { weekday: 'short', ...SHORT_DAY };

/** 7 -> 8, 130 -> 200: a round top for the scale, so that the label beside it is easy to read. */
const niceMax = (value) => {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 4)));
  return [1, 2, 4, 5, 8, 10].map((step) => step * power).find((candidate) => candidate >= value && candidate >= 4);
};

/** One measure per day as flat columns. Pointing at a day shows its figure in place of the total. */
export const DailyBars = ({ title, rows, format = String }) => {
  const [active, setActive] = useState(null);
  const top = niceMax(Math.max(...rows.map(({ value }) => value)));
  const shown = rows[active];

  return (
    <figure className="min-w-0 flex-1 basis-80 bg-surface-container-lowest px-5 py-4">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-on-surface-variant">
          {shown ? formatDay(shown.date, LONG_DAY) : `Last ${rows.length} days`}
          <span className="data ml-2 text-base font-semibold text-on-surface">
            {format(shown ? shown.value : rows.reduce((sum, { value }) => sum + value, 0))}
          </span>
        </span>
      </figcaption>
      <div aria-hidden="true" className="mt-3" onPointerLeave={() => setActive(null)}>
        <p className="data border-b border-surface-container text-right text-[11px] leading-4 text-on-surface-variant">
          {format(top)}
        </p>
        <div className="flex h-24 border-b border-outline-variant">
          {rows.map(({ date, value }, index) => (
            <div key={date} className="flex flex-1 items-end justify-center" onPointerEnter={() => setActive(index)}>
              <span
                className={clsx(
                  'w-3/5 max-w-6 rounded-t bg-secondary transition-opacity',
                  active !== null && active !== index && 'opacity-40'
                )}
                style={{ height: `${(value / top) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <p className="data mt-1 flex justify-between text-[11px] text-on-surface-variant">
          <span>{formatDay(rows[0].date, SHORT_DAY)}</span>
          <span>{formatDay(rows.at(-1).date, SHORT_DAY)}</span>
        </p>
      </div>
      <table className="sr-only">
        <caption>{title} per day</caption>
        <tbody>
          {rows.map(({ date, value }) => (
            <tr key={date}>
              <th scope="row">{formatDay(date, LONG_DAY)}</th>
              <td>{format(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};
