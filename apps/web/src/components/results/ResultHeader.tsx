import type { AnalysisResult } from '@pdf-insight/shared';
import { Download } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { pl } from '../../i18n/pl';
import { DOCUMENT_TYPE_LABELS, formatIsoDate, formatLanguage } from '../../lib/format';
import { Button } from '../ui/Button';

interface ResultHeaderProps {
  readonly result: AnalysisResult;
  readonly onDownload: () => void;
}

export function ResultHeader({ result, onDownload }: ResultHeaderProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { document } = result;

  // Move focus to the result, so keyboard and screen-reader users land on it.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const facts = [
    { label: pl.results.facts.type, value: DOCUMENT_TYPE_LABELS[document.type] },
    { label: pl.results.facts.language, value: formatLanguage(document.language) },
    {
      label: pl.results.facts.date,
      value: document.date === null ? null : formatIsoDate(document.date),
    },
    { label: pl.results.facts.pages, value: String(document.pages) },
  ];

  return (
    <header className="px-5 pt-7 pb-8 sm:px-8 sm:pt-9">
      <p className="text-sm font-medium text-graphite">{pl.results.heading}</p>
      <h2
        id="results-title"
        ref={titleRef}
        tabIndex={-1}
        className="type-display mt-2 max-w-[28ch] text-[clamp(1.6rem,3.6vw,2.35rem)] text-balance"
      >
        {document.title ?? pl.results.untitled}
      </h2>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-xs font-medium text-graphite">{fact.label}</dt>
            <dd className={`mt-1 font-semibold ${fact.value === null ? 'text-graphite' : ''}`}>
              {fact.value ?? pl.results.facts.unknown}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-7">
        <Button variant="primary" icon={Download} onClick={onDownload}>
          {pl.results.download}
        </Button>
      </div>
    </header>
  );
}
