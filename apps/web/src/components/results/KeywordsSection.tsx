import { pl } from '../../i18n/pl';
import { EmptyNote, ResultSection } from './ResultSection';

export function KeywordsSection({ keywords }: { readonly keywords: readonly string[] }) {
  return (
    <ResultSection id="keywords-title" title={pl.results.keywords}>
      {keywords.length === 0 ? (
        <EmptyNote>{pl.results.empty.keywords}</EmptyNote>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {keywords.map((keyword) => (
            <li
              key={keyword}
              className="rounded-full border border-rule-strong px-3 py-1 text-sm text-ink-soft"
            >
              {keyword}
            </li>
          ))}
        </ul>
      )}
    </ResultSection>
  );
}
