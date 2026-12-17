import { analysisResultSchema, type AnalysisResult } from '@pdf-insight/shared';
import { z } from 'zod';

/**
 * F-09: the most recent results, kept only in this browser (localStorage). Only the
 * validated result is stored, never the PDF or its full text. Entries are validated again
 * on load, so a corrupted or outdated entry is dropped instead of breaking the app.
 */
const STORAGE_KEY = 'pdf-insight:history:v1';
export const MAX_HISTORY_ENTRIES = 10;

const historyEntrySchema = z.object({
  id: z.string().min(1),
  savedAt: z.iso.datetime(),
  fileName: z.string(),
  fileSize: z.number().nonnegative(),
  result: analysisResultSchema,
});

export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export interface HistoryStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** localStorage can be unavailable (private mode, disabled storage) or throw on access. */
export function browserStorage(): HistoryStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadHistory(storage: HistoryStorage | null): HistoryEntry[] {
  if (storage === null) {
    return [];
  }
  try {
    const raw: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw.flatMap((item) => {
      const entry = historyEntrySchema.safeParse(item);
      return entry.success ? [entry.data] : [];
    });
  } catch {
    return [];
  }
}

export function addToHistory(
  storage: HistoryStorage | null,
  file: { readonly name: string; readonly size: number },
  result: AnalysisResult,
  now: Date = new Date(),
): HistoryEntry[] {
  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    savedAt: now.toISOString(),
    fileName: file.name,
    fileSize: file.size,
    result,
  };
  const others = loadHistory(storage).filter(
    (existing) =>
      existing.result.meta.generatedAt !== result.meta.generatedAt ||
      existing.fileName !== file.name,
  );
  return writeHistory(storage, [entry, ...others].slice(0, MAX_HISTORY_ENTRIES));
}

export function removeFromHistory(storage: HistoryStorage | null, id: string): HistoryEntry[] {
  return writeHistory(
    storage,
    loadHistory(storage).filter((entry) => entry.id !== id),
  );
}

export function clearHistory(storage: HistoryStorage | null): HistoryEntry[] {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do: storage is unavailable.
  }
  return [];
}

/** Writes the entries; when the storage is full, drops the oldest ones until they fit. */
function writeHistory(storage: HistoryStorage | null, entries: HistoryEntry[]): HistoryEntry[] {
  if (storage === null) {
    return entries;
  }
  for (let count = entries.length; count >= 0; count -= 1) {
    const kept = entries.slice(0, count);
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(kept));
      return kept;
    } catch {
      // Quota exceeded: try again with fewer entries.
    }
  }
  return [];
}
