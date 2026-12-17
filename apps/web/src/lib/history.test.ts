import { createValidAnalysisResult } from '@pdf-insight/shared/testing';
import { describe, expect, it } from 'vitest';

import {
  addToHistory,
  clearHistory,
  loadHistory,
  MAX_HISTORY_ENTRIES,
  removeFromHistory,
  type HistoryStorage,
} from './history';

class MemoryStorage implements HistoryStorage {
  readonly values = new Map<string, string>();
  constructor(private readonly quota = Number.POSITIVE_INFINITY) {}
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (value.length > this.quota) {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    }
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

function result(generatedAt: string) {
  const value = createValidAnalysisResult();
  value.meta.generatedAt = generatedAt;
  return value;
}

const file = { name: 'umowa.pdf', size: 1000 };

describe('analysis history', () => {
  it('stores the newest result first', () => {
    const storage = new MemoryStorage();
    addToHistory(storage, file, result('2026-12-17T10:00:00.000Z'));
    addToHistory(storage, { name: 'faktura.pdf', size: 10 }, result('2026-12-17T11:00:00.000Z'));
    expect(loadHistory(storage).map((entry) => entry.fileName)).toEqual([
      'faktura.pdf',
      'umowa.pdf',
    ]);
  });

  it(`keeps at most ${String(MAX_HISTORY_ENTRIES)} entries`, () => {
    const storage = new MemoryStorage();
    for (let index = 0; index < MAX_HISTORY_ENTRIES + 3; index += 1) {
      addToHistory(
        storage,
        file,
        result(`2026-12-17T10:${String(index).padStart(2, '0')}:00.000Z`),
      );
    }
    expect(loadHistory(storage)).toHaveLength(MAX_HISTORY_ENTRIES);
  });

  it('does not store the same result twice', () => {
    const storage = new MemoryStorage();
    const value = result('2026-12-17T10:00:00.000Z');
    addToHistory(storage, file, value);
    addToHistory(storage, file, value);
    expect(loadHistory(storage)).toHaveLength(1);
  });

  it('drops entries that no longer match the schema', () => {
    const storage = new MemoryStorage();
    addToHistory(storage, file, result('2026-12-17T10:00:00.000Z'));
    const raw = JSON.parse(storage.getItem('pdf-insight:history:v1') ?? '[]') as unknown[];
    storage.setItem('pdf-insight:history:v1', JSON.stringify([...raw, { id: 'x', broken: true }]));
    expect(loadHistory(storage)).toHaveLength(1);
  });

  it('survives corrupted storage and missing storage', () => {
    const storage = new MemoryStorage();
    storage.setItem('pdf-insight:history:v1', '{not json');
    expect(loadHistory(storage)).toEqual([]);
    expect(loadHistory(null)).toEqual([]);
    expect(addToHistory(null, file, result('2026-12-17T10:00:00.000Z'))).toHaveLength(1);
  });

  it('drops the oldest entries when the storage quota is exceeded', () => {
    const one = JSON.stringify([{ ...result('2026-12-17T10:00:00.000Z') }]).length;
    const storage = new MemoryStorage(one * 2.5);
    for (let index = 0; index < 5; index += 1) {
      addToHistory(storage, file, result(`2026-12-17T10:0${String(index)}:00.000Z`));
    }
    const kept = loadHistory(storage);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(5);
    expect(kept[0]?.result.meta.generatedAt).toBe('2026-12-17T10:04:00.000Z');
  });

  it('removes one entry or clears everything', () => {
    const storage = new MemoryStorage();
    const [entry] = addToHistory(storage, file, result('2026-12-17T10:00:00.000Z'));
    addToHistory(storage, file, result('2026-12-17T11:00:00.000Z'));
    expect(removeFromHistory(storage, entry?.id ?? '')).toHaveLength(1);
    expect(clearHistory(storage)).toEqual([]);
    expect(loadHistory(storage)).toEqual([]);
  });
});
