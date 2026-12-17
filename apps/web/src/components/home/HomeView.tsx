import { ShieldCheck } from 'lucide-react';

import { pl } from '../../i18n/pl';
import type { AppError } from '../../lib/errors';
import type { HistoryEntry } from '../../lib/history';
import { HistoryList } from '../history/HistoryList';
import { DropSheet } from '../upload/DropSheet';
import { HowItWorks } from './HowItWorks';

interface HomeViewProps {
  readonly onFile: (file: File) => void;
  readonly rejection: AppError | null;
  readonly history: readonly HistoryEntry[];
  readonly onOpenHistory: (entry: HistoryEntry) => void;
  readonly onRemoveHistory: (id: string) => void;
  readonly onClearHistory: () => void;
}

export function HomeView({
  onFile,
  rejection,
  history,
  onOpenHistory,
  onRemoveHistory,
  onClearHistory,
}: HomeViewProps) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-14 lg:py-20">
      <section aria-labelledby="home-title" className="lg:col-start-1 lg:row-start-1 lg:pt-4">
        <h1
          id="home-title"
          className="type-display max-w-[15ch] text-[clamp(2rem,6.2vw,3.6rem)] text-balance"
        >
          {pl.home.title}
        </h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-ink-soft">{pl.home.lead}</p>
      </section>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <DropSheet onFile={onFile} rejection={rejection} />
        <p className="mt-5 flex items-start gap-2.5 text-sm leading-relaxed text-graphite">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ink" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-ink">{pl.home.privacyTitle}. </strong>
            {pl.home.privacy} {pl.dropzone.autoStart}
          </span>
        </p>
      </div>

      <div className="border-t border-rule pt-10 lg:col-start-1 lg:row-start-2">
        <HowItWorks />
      </div>

      {history.length > 0 && (
        <div className="min-w-0 border-t border-rule pt-10 lg:col-start-1 lg:row-start-3">
          <HistoryList
            entries={history}
            onOpen={onOpenHistory}
            onRemove={onRemoveHistory}
            onClear={onClearHistory}
          />
        </div>
      )}
    </div>
  );
}
