import { z } from 'zod';

import { isCurrencyCode, isIsoDate, isLanguageCode } from '../iso';

/** Trimmed, non-empty text with an upper length bound. */
export function textSchema(maxLength: number) {
  return z.string().trim().min(1).max(maxLength);
}

/** List of text items without case-insensitive duplicates. */
export function uniqueTextListSchema(itemMaxLength: number, maxItems: number) {
  return z
    .array(textSchema(itemMaxLength))
    .max(maxItems)
    .refine(hasNoDuplicates, { error: 'List items must be unique (case-insensitive)' });
}

export const isoDateSchema = z
  .string()
  .refine(isIsoDate, { error: 'Expected an ISO 8601 date: YYYY-MM-DD, YYYY-MM or YYYY' });

export const languageCodeSchema = z
  .string()
  .refine(isLanguageCode, { error: 'Expected an ISO 639-1 language code, e.g. "pl"' });

export const currencyCodeSchema = z
  .string()
  .refine(isCurrencyCode, { error: 'Expected an ISO 4217 currency code, e.g. "PLN"' });

function hasNoDuplicates(items: readonly string[]): boolean {
  // toLowerCase (not toLocaleLowerCase) keeps the result identical in every runtime locale.
  return new Set(items.map((item) => item.toLowerCase())).size === items.length;
}
