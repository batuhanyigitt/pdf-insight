import { History } from 'lucide-react';

import { pl } from '../../i18n/pl';
import { formatFileSize, formatSavedAt } from '../../lib/format';
import type { HistoryEntry } from '../../lib/history';

/** Shown instead of the page preview for a result opened from the history: the PDF is not stored. */
export function ArchivedDocumentPanel({ entry }: { readonly entry: HistoryEntry }) {
  return (
    <section
      aria-labelledby="archived-title"
      className="overflow-hidden rounded-2xl border border-rule bg-paper"
    >
      <div className="flex items-start gap-3 border-b border-rule p-4">
        <History className="mt-0.5 size-5 shrink-0 text-ink" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="archived-title" className="text-xs font-medium text-graphite">
            {pl.document.archivedTitle}
          </h2>
          <p className="truncate font-semibold" title={entry.fileName}>
            {entry.fileName}
          </p>
          <p className="mt-0.5 text-sm text-graphite">
            {formatFileSize(entry.fileSize)}, {pl.document.pageCount(entry.result.document.pages)}
          </p>
        </div>
      </div>
      <dl className="border-b border-rule px-4 py-3 text-sm">
        <dt className="text-xs font-medium text-graphite">{pl.document.archivedSavedAt}</dt>
        <dd className="mt-0.5 font-semibold">{formatSavedAt(entry.savedAt)}</dd>
      </dl>
      <p className="bg-desk px-4 py-4 text-sm leading-relaxed text-ink-soft">
        {pl.document.archivedNote}
      </p>
    </section>
  );
}
