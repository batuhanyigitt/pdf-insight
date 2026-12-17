import type { AnalysisResult } from '@pdf-insight/shared';

import { pl } from '../../i18n/pl';
import { downloadJson, resultFileName } from '../../lib/download';
import { Notice } from '../ui/Notice';
import { AmountsSection } from './AmountsSection';
import { DatesSection } from './DatesSection';
import { JsonSection } from './JsonSection';
import { KeywordsSection } from './KeywordsSection';
import { PartiesSection } from './PartiesSection';
import { ResultHeader } from './ResultHeader';
import { SummarySection } from './SummarySection';

/** F-05: the validated result as a single report sheet, followed by the raw JSON. */
export function ResultsView({ result }: { readonly result: AnalysisResult }) {
  const download = () => {
    downloadJson(result, resultFileName(result.document.fileName));
  };
  const { pagesWithoutText, truncated, ocrPages, promptInjection, chunks } = result.meta;
  const notices = [
    promptInjection.detected && {
      key: 'injection',
      tone: 'caution' as const,
      text:
        promptInjection.pages.length > 0
          ? pl.results.promptInjection(promptInjection.pages)
          : pl.results.promptInjectionUnlocated,
    },
    ocrPages.length > 0 && {
      key: 'ocr',
      tone: 'info' as const,
      text: pl.results.ocrPages(ocrPages),
    },
    pagesWithoutText.length > 0 && {
      key: 'no-text',
      tone: 'caution' as const,
      text: pl.results.pagesWithoutText(pagesWithoutText),
    },
    truncated && { key: 'truncated', tone: 'caution' as const, text: pl.results.truncated },
    chunks > 1 && { key: 'chunks', tone: 'info' as const, text: pl.results.chunks(chunks) },
  ].filter((notice) => notice !== false);

  return (
    <div className="flex flex-col gap-6">
      <article aria-labelledby="results-title" className="rounded-2xl bg-paper shadow-paper">
        <ResultHeader result={result} onDownload={download} />

        {notices.length > 0 && (
          <div className="flex flex-col gap-3 px-5 pb-8 sm:px-8">
            {notices.map((notice) => (
              <Notice key={notice.key} tone={notice.tone}>
                {notice.text}
              </Notice>
            ))}
          </div>
        )}

        <SummarySection result={result} />
        <AmountsSection amounts={result.amounts} />
        <PartiesSection entities={result.entities} />
        <DatesSection dates={result.dates} />
        <KeywordsSection keywords={result.keywords} />
      </article>

      <JsonSection result={result} onDownload={download} />
    </div>
  );
}
