import type { AnalysisResult } from '@pdf-insight/shared';
import { useCallback, useState } from 'react';

import {
  addToHistory,
  browserStorage,
  clearHistory,
  loadHistory,
  removeFromHistory,
  type HistoryEntry,
} from '../lib/history';

export interface AnalysisHistory {
  readonly entries: readonly HistoryEntry[];
  readonly add: (
    file: { readonly name: string; readonly size: number },
    result: AnalysisResult,
  ) => void;
  readonly remove: (id: string) => void;
  readonly clear: () => void;
}

/** F-09: recent results kept in this browser's localStorage. */
export function useAnalysisHistory(): AnalysisHistory {
  const [entries, setEntries] = useState<readonly HistoryEntry[]>(() =>
    loadHistory(browserStorage()),
  );

  const add = useCallback(
    (file: { readonly name: string; readonly size: number }, result: AnalysisResult) => {
      setEntries(addToHistory(browserStorage(), file, result));
    },
    [],
  );
  const remove = useCallback((id: string) => {
    setEntries(removeFromHistory(browserStorage(), id));
  }, []);
  const clear = useCallback(() => {
    setEntries(clearHistory(browserStorage()));
  }, []);

  return { entries, add, remove, clear };
}
