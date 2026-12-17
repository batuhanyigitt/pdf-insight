import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { useElapsedSeconds } from '../../hooks/useElapsedSeconds';
import { pl } from '../../i18n/pl';
import { formatFileSize } from '../../lib/format';
import type { ExtractedDocument, ReadingProgress, SelectedFile } from '../../lib/workflow';
import { Button } from '../ui/Button';

type StepState = 'done' | 'active' | 'waiting';

type ProcessingPanelProps =
  | { readonly stage: 'reading'; readonly file: SelectedFile; readonly progress: ReadingProgress }
  | {
      readonly stage: 'analyzing';
      readonly file: SelectedFile;
      readonly document: ExtractedDocument;
      readonly startedAt: number;
      readonly onCancel: () => void;
    };

/** F-06 loading state: the four steps of the flow with live progress of the current one. */
export function ProcessingPanel(props: ProcessingPanelProps) {
  const { file } = props;
  const isReading = props.stage === 'reading';

  return (
    <section
      aria-labelledby="processing-title"
      aria-busy="true"
      className="rounded-2xl border border-rule bg-paper p-6 sm:p-8"
    >
      <h2 id="processing-title" className="type-heading text-2xl">
        {pl.processing.title}
      </h2>

      <ol className="mt-8">
        <Step index={1} state="done" title={pl.processing.steps.file}>
          <span className="break-all">{file.name}</span>, {formatFileSize(file.size)}
        </Step>
        <Step index={2} state={isReading ? 'active' : 'done'} title={pl.processing.steps.reading}>
          {isReading ? (
            <ReadingDetails progress={props.progress} />
          ) : (
            pl.processing.readDone(props.document.pageCount, props.document.characterCount)
          )}
        </Step>
        <Step
          index={3}
          state={isReading ? 'waiting' : 'active'}
          title={pl.processing.steps.analysis}
        >
          {isReading ? pl.processing.waiting : <AnalysisDetails startedAt={props.startedAt} />}
        </Step>
        <Step index={4} state="waiting" title={pl.processing.steps.result} isLast>
          {pl.processing.waiting}
        </Step>
      </ol>

      {!isReading && (
        <div className="mt-8 border-t border-rule pt-6">
          <Button variant="secondary" onClick={props.onCancel}>
            {pl.processing.cancel}
          </Button>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {!isReading
          ? pl.processing.announceAnalysis
          : props.progress.phase === 'ocr'
            ? pl.processing.announceOcr
            : pl.processing.announceReading}
      </p>
    </section>
  );
}

function Step({
  index,
  state,
  title,
  isLast = false,
  children,
}: {
  readonly index: number;
  readonly state: StepState;
  readonly title: string;
  readonly isLast?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <li
      className="relative flex gap-4 pb-7 last:pb-0"
      aria-current={state === 'active' ? 'step' : undefined}
    >
      {!isLast && (
        <span
          aria-hidden="true"
          className={`absolute top-9 bottom-1 left-[15px] w-px ${state === 'done' ? 'bg-ink' : 'bg-rule'}`}
        />
      )}
      <span
        aria-hidden="true"
        className={`relative flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
          state === 'done'
            ? 'bg-ink text-white'
            : state === 'active'
              ? 'bg-marker text-ink ring-4 ring-marker-soft'
              : 'border border-rule-strong text-graphite'
        }`}
      >
        {state === 'done' ? <Check className="size-4" strokeWidth={3} /> : index}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className={`font-semibold ${state === 'waiting' ? 'text-graphite' : 'text-ink'}`}>
          {title}
        </p>
        <div className="mt-1 text-sm text-graphite">{children}</div>
      </div>
    </li>
  );
}

function ReadingDetails({ progress }: { readonly progress: ReadingProgress }) {
  if (progress.total === null) {
    return <span>{pl.processing.opening}</span>;
  }
  const isOcr = progress.phase === 'ocr';
  const percent = Math.round((progress.current / progress.total) * 100);
  return (
    <div className="max-w-sm">
      {isOcr && <span className="block font-medium text-ink">{pl.processing.ocrTitle}</span>}
      <span className="tabular-nums">
        {isOcr
          ? pl.processing.ocrProgress(progress.current, progress.total)
          : pl.processing.readingProgress(progress.current, progress.total)}
      </span>
      <div
        role="progressbar"
        aria-label={isOcr ? pl.processing.ocrTitle : pl.processing.steps.reading}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.current}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-rule"
      >
        <div
          className="h-full rounded-full bg-ink transition-[width]"
          style={{ width: `${String(percent)}%` }}
        />
      </div>
      {isOcr && <span className="mt-2 block text-xs">{pl.processing.ocrHint}</span>}
    </div>
  );
}

function AnalysisDetails({ startedAt }: { readonly startedAt: number }) {
  const seconds = useElapsedSeconds(startedAt);
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-2 text-ink">
        <span
          className="size-3.5 animate-spin rounded-full border-2 border-rule border-t-ink"
          aria-hidden="true"
        />
        <span className="tabular-nums">{pl.processing.elapsed(seconds)}</span>
      </span>
      <span>{pl.processing.analysisHint}</span>
    </div>
  );
}
