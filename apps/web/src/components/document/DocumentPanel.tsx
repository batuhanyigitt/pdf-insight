import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useId, useState, type KeyboardEvent } from 'react';

import { pl } from '../../i18n/pl';
import { formatFileSize } from '../../lib/format';
import type { ExtractedDocument, SelectedFile } from '../../lib/workflow';
import { PagePreview } from './PagePreview';

type DocumentView = 'preview' | 'text';
const VIEWS: readonly DocumentView[] = ['preview', 'text'];

interface DocumentPanelProps {
  readonly file: SelectedFile;
  readonly pdf: PDFDocumentProxy | null;
  readonly document: ExtractedDocument | null;
}

/** The source document: file facts, page preview and the text that was sent for analysis. */
export function DocumentPanel({ file, pdf, document }: DocumentPanelProps) {
  const baseId = useId();
  const [view, setView] = useState<DocumentView>('preview');
  const [pageNumber, setPageNumber] = useState(1);
  const pageCount = document?.pageCount ?? pdf?.numPages ?? null;
  const currentPage = pageCount === null ? 1 : Math.min(pageNumber, pageCount);
  const pageText = document?.pages[currentPage - 1]?.text ?? null;

  const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    event.preventDefault();
    const next = view === 'preview' ? 'text' : 'preview';
    setView(next);
    window.document.getElementById(`${baseId}-tab-${next}`)?.focus();
  };

  return (
    <section
      aria-labelledby={`${baseId}-title`}
      className="overflow-hidden rounded-2xl border border-rule bg-paper"
    >
      <div className="flex items-start gap-3 border-b border-rule p-4">
        <FileText className="mt-0.5 size-5 shrink-0 text-ink" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id={`${baseId}-title`} className="text-xs font-medium text-graphite">
            {pl.document.title}
          </h2>
          <p className="truncate font-semibold" title={file.name}>
            {file.name}
          </p>
          <p className="mt-0.5 text-sm text-graphite">
            {formatFileSize(file.size)}
            {pageCount !== null && `, ${pl.document.pageCount(pageCount)}`}
          </p>
        </div>
      </div>

      {pdf !== null && pageCount !== null && (
        <>
          <div
            role="tablist"
            aria-label={pl.document.tabsLabel}
            className="flex gap-1 border-b border-rule px-3 pt-2"
          >
            {VIEWS.map((tab) => (
              <button
                key={tab}
                id={`${baseId}-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={view === tab}
                aria-controls={`${baseId}-panel`}
                tabIndex={view === tab ? 0 : -1}
                onClick={() => {
                  setView(tab);
                }}
                onKeyDown={handleTabKey}
                className={`-mb-px border-b-2 px-3 pt-1.5 pb-2.5 text-sm font-medium transition-colors ${
                  view === tab
                    ? 'border-ink text-ink'
                    : 'border-transparent text-graphite hover:text-ink'
                }`}
              >
                {pl.document.tabs[tab]}
              </button>
            ))}
          </div>

          <div
            id={`${baseId}-panel`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${view}`}
            className="bg-desk p-4"
          >
            {view === 'preview' ? (
              <PagePreview pdf={pdf} pageNumber={currentPage} />
            ) : (
              <PageTextView
                pageNumber={currentPage}
                text={pageText}
                isOcr={document?.ocrPages.includes(currentPage) ?? false}
              />
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-rule px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setPageNumber(currentPage - 1);
              }}
              disabled={currentPage <= 1}
              aria-label={pl.document.previousPage}
              className="flex size-9 items-center justify-center rounded-lg text-ink hover:bg-ink/5 disabled:text-rule-strong disabled:hover:bg-transparent"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <p className="text-sm font-medium tabular-nums" aria-live="polite">
              {pl.document.pageOf(currentPage, pageCount)}
            </p>
            <button
              type="button"
              onClick={() => {
                setPageNumber(currentPage + 1);
              }}
              disabled={currentPage >= pageCount}
              aria-label={pl.document.nextPage}
              className="flex size-9 items-center justify-center rounded-lg text-ink hover:bg-ink/5 disabled:text-rule-strong disabled:hover:bg-transparent"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}

      {document !== null &&
        (document.ocrPages.length > 0 || document.pagesWithoutText.length > 0) && (
          <div className="border-t border-rule px-4 py-3 text-xs leading-relaxed text-graphite">
            {document.ocrPages.length > 0 && <p>{pl.document.ocrPages(document.ocrPages)}</p>}
            {document.pagesWithoutText.length > 0 && (
              <p>{pl.document.pagesWithoutText(document.pagesWithoutText)}</p>
            )}
          </div>
        )}
    </section>
  );
}

function PageTextView({
  pageNumber,
  text,
  isOcr,
}: {
  readonly pageNumber: number;
  readonly text: string | null;
  readonly isOcr: boolean;
}) {
  if (text === null) {
    return <p className="py-10 text-center text-sm text-graphite">{pl.document.textPending}</p>;
  }
  if (text.length === 0) {
    return <p className="py-10 text-center text-sm text-graphite">{pl.document.pageWithoutText}</p>;
  }
  return (
    <>
      {isOcr && (
        <p className="mb-3 text-xs leading-relaxed text-graphite">{pl.document.ocrPageNote}</p>
      )}
      <pre
        tabIndex={0}
        role="region"
        aria-label={pl.document.textLabel(pageNumber)}
        className="max-h-[32rem] overflow-auto rounded-sm bg-paper p-4 font-sans text-[0.8125rem] leading-relaxed whitespace-pre-wrap text-ink-soft shadow-paper"
      >
        {text}
      </pre>
    </>
  );
}
