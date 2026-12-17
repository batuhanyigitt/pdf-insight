import type { DateEntry } from '@pdf-insight/shared';

import { pl } from '../../i18n/pl';
import { formatIsoDate } from '../../lib/format';
import { EmptyNote, ResultSection } from './ResultSection';

/** Dates form a timeline, so they are shown in chronological order. */
export function DatesSection({ dates }: { readonly dates: readonly DateEntry[] }) {
  const sorted = [...dates].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <ResultSection id="dates-title" title={pl.results.dates}>
      {sorted.length === 0 ? (
        <EmptyNote>{pl.results.empty.dates}</EmptyNote>
      ) : (
        <ol className="relative flex flex-col">
          {sorted.map((entry, index) => (
            <li
              key={`${entry.date}-${entry.context}`}
              className="relative grid gap-1 pb-5 pl-7 last:pb-0 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6"
            >
              {index < sorted.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute top-4 bottom-0 left-[5px] w-px bg-rule"
                />
              )}
              <span
                aria-hidden="true"
                className="absolute top-[0.45rem] left-0 size-[11px] rounded-full border-2 border-ink bg-paper"
              />
              <time dateTime={entry.date} className="font-semibold tabular-nums">
                {formatIsoDate(entry.date)}
              </time>
              <span className="text-ink-soft">{entry.context}</span>
            </li>
          ))}
        </ol>
      )}
    </ResultSection>
  );
}
