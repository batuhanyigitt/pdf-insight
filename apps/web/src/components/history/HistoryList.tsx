import { Trash2, X } from 'lucide-react';
import { useState } from 'react';

import { pl } from '../../i18n/pl';
import { DOCUMENT_TYPE_LABELS, formatSavedAt } from '../../lib/format';
import type { HistoryEntry } from '../../lib/history';
import { Button } from '../ui/Button';

interface HistoryListProps {
  readonly entries: readonly HistoryEntry[];
  readonly onOpen: (entry: HistoryEntry) => void;
  readonly onRemove: (id: string) => void;
  readonly onClear: () => void;
}

/** F-09: recent results stored in this browser, newest first. */
export function HistoryList({ entries, onOpen, onRemove, onClear }: HistoryListProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);

  if (entries.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="history-title">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="history-title" className="type-heading text-lg">
          {pl.history.title}
        </h2>
        {!confirmingClear && (
          <Button
            variant="quiet"
            size="sm"
            icon={Trash2}
            onClick={() => {
              setConfirmingClear(true);
            }}
          >
            {pl.history.clear}
          </Button>
        )}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-graphite">{pl.history.note}</p>

      {confirmingClear && (
        <div
          role="group"
          aria-label={pl.history.clear}
          className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-rule bg-desk px-4 py-3 text-sm"
        >
          <p className="mr-auto font-medium">{pl.history.clearConfirm}</p>
          <Button
            variant="dark"
            size="sm"
            onClick={() => {
              setConfirmingClear(false);
              onClear();
            }}
          >
            {pl.history.clearConfirmYes}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setConfirmingClear(false);
            }}
          >
            {pl.history.clearConfirmNo}
          </Button>
        </div>
      )}

      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {entries.map((entry) => {
          const { document } = entry.result;
          return (
            <li key={entry.id} className="flex items-center gap-2 py-1">
              <button
                type="button"
                onClick={() => {
                  onOpen(entry);
                }}
                aria-label={pl.history.open(entry.fileName)}
                className="group min-w-0 flex-1 rounded-lg px-2 py-2.5 text-left hover:bg-ink/[0.035]"
              >
                <span className="block truncate font-semibold group-hover:underline group-hover:decoration-marker-deep group-hover:underline-offset-4">
                  {document.title ?? entry.fileName}
                </span>
                <span className="mt-0.5 block truncate text-sm text-graphite">
                  {DOCUMENT_TYPE_LABELS[document.type]}, {formatSavedAt(entry.savedAt)}
                  {document.title !== null && `, ${entry.fileName}`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemove(entry.id);
                }}
                aria-label={pl.history.remove(entry.fileName)}
                title={pl.history.remove(entry.fileName)}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-graphite hover:bg-ink/5 hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
