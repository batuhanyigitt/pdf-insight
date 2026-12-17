import type { AnalysisResult } from '@pdf-insight/shared';

import { pl } from '../../i18n/pl';
import { ResultSection } from './ResultSection';

export function SummarySection({ result }: { readonly result: AnalysisResult }) {
  return (
    <ResultSection id="summary-title" title={pl.results.summary}>
      <p className="max-w-[68ch] text-[1.0625rem] leading-[1.7] text-ink">{result.summary}</p>

      <h4 className="mt-8 font-semibold">{pl.results.keyPoints}</h4>
      <ul className="mt-3 flex max-w-[68ch] flex-col gap-3">
        {result.keyPoints.map((point) => (
          <li key={point} className="flex gap-3 leading-relaxed text-ink-soft">
            <span
              aria-hidden="true"
              className="mt-[0.6em] h-1.5 w-3 shrink-0 rounded-[2px] bg-marker"
            />
            {point}
          </li>
        ))}
      </ul>
    </ResultSection>
  );
}
