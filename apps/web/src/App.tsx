import { analysisClient, isDemoMode } from './api';
import { HomeView } from './components/home/HomeView';
import { AppFooter } from './components/layout/AppFooter';
import { AppHeader } from './components/layout/AppHeader';
import { DemoBanner } from './components/layout/DemoBanner';
import { WorkspaceView } from './components/workspace/WorkspaceView';
import { useAnalysisHistory } from './hooks/useAnalysisHistory';
import { useDocumentAnalysis } from './hooks/useDocumentAnalysis';
import { pl } from './i18n/pl';

export function App() {
  const history = useAnalysisHistory();
  const analysis = useDocumentAnalysis(analysisClient, { onResult: history.add });
  const { state } = analysis;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-10 rounded-md bg-paper px-3 py-2 font-semibold shadow-paper focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        {pl.app.skipToContent}
      </a>
      {isDemoMode && <DemoBanner />}
      <AppHeader onHome={analysis.reset} />
      <main id="main" className="flex-1">
        {state.status === 'idle' ? (
          <HomeView
            onFile={analysis.selectFile}
            rejection={state.rejection}
            history={history.entries}
            onOpenHistory={analysis.openArchived}
            onRemoveHistory={history.remove}
            onClearHistory={history.clear}
          />
        ) : (
          <WorkspaceView state={state} analysis={analysis} />
        )}
      </main>
      <AppFooter />
    </div>
  );
}
