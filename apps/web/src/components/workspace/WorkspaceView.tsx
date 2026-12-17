import { Upload } from 'lucide-react';

import type { DocumentAnalysis } from '../../hooks/useDocumentAnalysis';
import { pl } from '../../i18n/pl';
import type { WorkflowState } from '../../lib/workflow';
import { ArchivedDocumentPanel } from '../document/ArchivedDocumentPanel';
import { DocumentPanel } from '../document/DocumentPanel';
import { ErrorPanel } from '../feedback/ErrorPanel';
import { ProcessingPanel } from '../processing/ProcessingPanel';
import { ResultsView } from '../results/ResultsView';
import { Button } from '../ui/Button';

type ActiveState = Exclude<WorkflowState, { status: 'idle' }>;

interface WorkspaceViewProps {
  readonly state: ActiveState;
  readonly analysis: DocumentAnalysis;
}

/** Everything after a file is chosen: the document on one side, progress or results on the other. */
export function WorkspaceView({ state, analysis }: WorkspaceViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="sr-only">
        {pl.workspace.heading(state.status === 'archived' ? state.entry.fileName : state.file.name)}
      </h1>
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" icon={Upload} onClick={analysis.reset}>
          {pl.workspace.newFile}
        </Button>
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:gap-8">
        <aside className="order-2 lg:sticky lg:top-6 lg:order-1">
          {state.status === 'archived' ? (
            <ArchivedDocumentPanel entry={state.entry} />
          ) : (
            <DocumentPanel
              file={state.file}
              pdf={analysis.pdf}
              document={state.status === 'reading' ? null : state.document}
            />
          )}
        </aside>

        <div className="order-1 min-w-0 lg:order-2">
          <MainPanel state={state} analysis={analysis} />
        </div>
      </div>
    </div>
  );
}

function MainPanel({ state, analysis }: WorkspaceViewProps) {
  switch (state.status) {
    case 'reading':
      return <ProcessingPanel stage="reading" file={state.file} progress={state.progress} />;
    case 'analyzing':
      return (
        <ProcessingPanel
          stage="analyzing"
          file={state.file}
          document={state.document}
          startedAt={state.startedAt}
          onCancel={analysis.cancel}
        />
      );
    case 'failed':
      return (
        <ErrorPanel
          error={state.error}
          canRetry={state.document !== null}
          onRetry={analysis.retry}
          onChooseAnother={analysis.reset}
        />
      );
    case 'archived':
      return <ResultsView result={state.entry.result} />;
    case 'success':
      return (
        <>
          <ResultsView result={state.result} />
          <p className="sr-only" role="status">
            {pl.processing.announceDone}
          </p>
        </>
      );
  }
}
