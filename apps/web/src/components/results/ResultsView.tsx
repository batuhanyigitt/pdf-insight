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
  const { pagesWithoutText, truncated } = result.meta;

  return (
    <div className="flex flex-col gap-6">
      <article aria-labelledby="results-title" className="rounded-2xl bg-paper shadow-paper">
        <ResultHeader result={result} onDownload={download} />

        {(pagesWithoutText.length > 0 || truncated) && (
          <div className="flex flex-col gap-3 px-5 pb-8 sm:px-8">
            {pagesWithoutText.length > 0 && (
              <Notice tone="caution">{pl.results.pagesWithoutText(pagesWithoutText)}</Notice>
            )}
            {truncated && <Notice tone="caution">{pl.results.truncated}</Notice>}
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
