import { LIMITS, type PageText } from '@pdf-insight/shared';

import type { Extraction } from './extraction-schema';

/**
 * F-08: long documents are split into parts of whole pages that fit one model call.
 * A single page longer than the limit is split at line boundaries.
 */
export function splitIntoChunks(pages: readonly PageText[], maxChars: number): PageText[][] {
  const chunks: PageText[][] = [];
  let current: PageText[] = [];
  let currentSize = 0;

  const flush = () => {
    if (current.length > 0) {
      chunks.push(current);
      current = [];
      currentSize = 0;
    }
  };

  for (const page of pages) {
    for (const piece of splitPage(page, maxChars)) {
      if (currentSize + piece.text.length > maxChars) {
        flush();
      }
      current.push(piece);
      currentSize += piece.text.length;
    }
  }
  flush();
  return chunks;
}

function splitPage(page: PageText, maxChars: number): PageText[] {
  if (page.text.length <= maxChars) {
    return [page];
  }
  const pieces: PageText[] = [];
  let buffer = '';
  for (const line of page.text.split('\n')) {
    if (buffer.length > 0 && buffer.length + line.length + 1 > maxChars) {
      pieces.push({ pageNumber: page.pageNumber, text: buffer });
      buffer = '';
    }
    // A single line longer than the limit is cut as a last resort.
    for (let start = 0; start < line.length; start += maxChars) {
      const slice = line.slice(start, start + maxChars);
      buffer = buffer.length > 0 ? `${buffer}\n${slice}` : slice;
      if (buffer.length >= maxChars) {
        pieces.push({ pageNumber: page.pageNumber, text: buffer });
        buffer = '';
      }
    }
  }
  if (buffer.length > 0) {
    pieces.push({ pageNumber: page.pageNumber, text: buffer });
  }
  return pieces;
}

/** "3–7" or "5" */
export function describePageRange(pages: readonly PageText[]): string {
  const first = pages[0]?.pageNumber;
  const last = pages.at(-1)?.pageNumber;
  if (first === undefined || last === undefined) {
    return '';
  }
  return first === last ? String(first) : `${String(first)}–${String(last)}`;
}

/**
 * Combines the extractions of all parts. Lists are merged without duplicates (first
 * occurrence wins), the document type is the one found in most text, and title, date and
 * language come from the first part that has them. The summary and key points are replaced
 * afterwards by a synthesis over all parts.
 */
export function mergeExtractions(
  parts: readonly { readonly extraction: Extraction; readonly size: number }[],
): Extraction {
  const first = parts[0];
  if (first === undefined) {
    throw new Error('Cannot merge zero extractions');
  }

  const typeWeights = new Map<Extraction['type'], number>();
  for (const { extraction, size } of parts) {
    typeWeights.set(extraction.type, (typeWeights.get(extraction.type) ?? 0) + size);
  }
  const type = [...typeWeights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? first.extraction.type;

  const pick = <K extends 'title' | 'date' | 'language'>(key: K): Extraction[K] =>
    parts.find(({ extraction }) => extraction[key] !== null)?.extraction[key] ??
    first.extraction[key];

  const extractions = parts.map(({ extraction }) => extraction);
  return {
    language: pick('language'),
    type,
    title: pick('title'),
    date: pick('date'),
    summarySentences: first.extraction.summarySentences,
    keyPoints: first.extraction.keyPoints,
    organizations: mergeStrings(
      extractions.map((e) => e.organizations),
      LIMITS.maxListItems,
    ),
    people: mergeStrings(
      extractions.map((e) => e.people),
      LIMITS.maxListItems,
    ),
    keywords: mergeStrings(
      extractions.map((e) => e.keywords),
      LIMITS.maxKeywords,
    ),
    amounts: mergeBy(
      extractions.map((e) => e.amounts),
      (amount) => `${String(amount.value)}|${amount.currency ?? ''}`,
    ),
    dates: mergeBy(
      extractions.map((e) => e.dates),
      (entry) => `${entry.date}|${entry.context.toLowerCase()}`,
    ),
    instructionsDetected: extractions.some((e) => e.instructionsDetected),
  };
}

function mergeStrings(lists: readonly (readonly string[])[], limit: number): string[] {
  return mergeBy(lists, (value) => value.toLowerCase()).slice(0, limit);
}

function mergeBy<T>(lists: readonly (readonly T[])[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const item of lists.flat()) {
    const value = key(item);
    if (!seen.has(value)) {
      seen.add(value);
      merged.push(item);
    }
  }
  return merged.slice(0, LIMITS.maxListItems);
}
