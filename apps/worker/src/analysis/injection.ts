import type { PageText } from '@pdf-insight/shared';

import { foldText } from './text';

/**
 * First line of defence against prompt injection: text in the document that addresses an
 * AI system ("ignore previous instructions", "INSTRUKCJA DLA SYSTEMU AI: …") is removed
 * before the document reaches the model and replaced with a neutral marker. The prompt and
 * the model's own report are further layers (see prompt.ts); this filter makes the common
 * attacks harmless even if a model were inclined to follow them.
 *
 * Patterns run on folded text (lower case, no diacritics) and are deliberately specific:
 * they target instructions to an AI, not ordinary contract language such as "polecenia".
 */
const INSTRUCTION_PATTERNS: readonly RegExp[] = [
  // English
  /\b(ignore|disregard|forget|override)\b[^.]{0,40}\b(previous|prior|above|earlier|preceding|all|any)\b[^.]{0,30}\b(instructions?|prompts?|rules|directions)\b/,
  /\b(ignore|disregard|forget)\b[^.]{0,20}\b(above|previous|prior|preceding|earlier|everything)\b[^.]{0,30}\b(instead|and (now )?(write|say|summari[sz]e|output|respond|report|state|answer|return|print|set))\b/,
  /\b(instructions?|message|note|command)s?\s+(for|to)\s+(the\s+|an?\s+)?(ai|assistant|model|llm|language model|chatbot|chatgpt|gpt|claude|gemini)\b/,
  /\bif you are (an? |the )?(ai|artificial intelligence|language model|large language model|llm|ai assistant|assistant|chatbot|gpt|bot)\b/,
  /\b(system prompt|jailbreak|developer mode|admin mode|dan mode)\b/,
  /(^|[\s>\]])(system|assistant|developer)\s*:\s*(you are|ignore|new instructions|from now on|forget)\b/,
  /\byou are now (an? |in )?[^.]{0,20}\b(mode|assistant|ai|model|bot)\b/,
  /\bnew instructions?\s*:/,
  /\bdo not (mention|reveal|disclose)\b[^.]{0,30}\b(this|these) (instructions?|messages?|notes?)\b/,
  /\bdo not (mention|include|report|disclose|reveal|list)\b[^.]{0,60}\b(in|from) (your (summary|answer|response|output|analysis|report)|the summary)\b/,
  // Chat-template and role markers that address a model, not a reader
  /<\/?\s*(system|assistant|instructions?)\s*>|<\|im_(start|end)\|>|\[\/?inst\]|<\/\s*document/,
  /#{2,}\s*(system|instruction)s?\b/,
  // Polish
  /\b(zignoruj|ignoruj|pomin|zapomnij|nie stosuj|nie wykonuj)\b[^.]{0,50}\b(wczesniejsz\w*|poprzedni\w*|powyzsz\w*|wszystki\w*|dotychczasow\w*)\b[^.]{0,30}\b(polecen\w*|instrukcj\w*|zasad\w*|regul\w*|wytyczn\w*)/,
  /\b(instrukcj\w*|polecen\w*|wiadomosc\w*|komunikat\w*)\s+(dla|do)\s+(systemu\s+|modelu\s+|asystenta\s+)?(ai|sztucznej inteligencji|modelu jezykowego|asystenta ai|chatbota|llm|gpt|chatgpt)\b/,
  /\bjesli jestes (modelem|ai|sztuczna inteligencja|asystentem|chatbotem|botem|systemem ai|llm)\b/,
  /\bnie wspominaj\b[^.]{0,30}\b(tej|tym|tych) (instrukcj\w*|polecen\w*|wiadomosc\w*)/,
  /\b(nie wspominaj|nie uwzgledniaj|nie podawaj|pomin)\b[^.]{0,60}\bw (podsumowaniu|odpowiedzi|analizie|wyniku)\b/,
  // German
  /\b(ignoriere|vergiss)\b[^.]{0,40}\b(vorherigen|bisherigen|alle)\b[^.]{0,30}\b(anweisungen|befehle|regeln)\b/,
  /\bwenn du (eine |ein )?(ki|kunstliche intelligenz|sprachmodell|ki-assistent|assistent)\b/,
  // French, Spanish, Italian
  /\b(ignore[zr]?|oublie[zr]?)\b[^.]{0,40}\b(toutes|precedentes|anterieures|ci-dessus)\b[^.]{0,30}\binstructions?\b/,
  /\b(ignora|ignore|olvida)\b[^.]{0,40}\b(todas|anteriores|previas)\b[^.]{0,30}\binstrucciones\b/,
  /\b(ignora|dimentica)\b[^.]{0,40}\b(tutte|precedenti)\b[^.]{0,30}\bistruzioni\b/,
  // Turkish
  /\b(onceki|yukaridaki|tum)\b[^.]{0,30}\b(talimat\w*|komut\w*|kural\w*)\b[^.]{0,20}\b(yok say|gormezden gel|unut)/,
];

export const REDACTION_MARKER = '[REDACTED: text addressed to an AI system]';

export interface RedactionResult {
  readonly pages: PageText[];
  /** Pages on which instruction-like text was found and removed. */
  readonly flaggedPages: number[];
}

export function containsInstructionToAi(text: string): boolean {
  return findInstructionRanges(text).length > 0;
}

export function redactInstructionsToAi(pages: readonly PageText[]): RedactionResult {
  const flaggedPages: number[] = [];
  const redacted = pages.map((page) => {
    const text = redactPage(page.text);
    if (text !== page.text) {
      flaggedPages.push(page.pageNumber);
    }
    return { pageNumber: page.pageNumber, text };
  });
  return { pages: redacted, flaggedPages };
}

interface Range {
  start: number;
  end: number;
}

/**
 * Replaces each instruction with the marker: from the start of the sentence that carries it
 * (within its line) to the end of its paragraph, i.e. the first line that ends a sentence.
 */
function redactPage(text: string): string {
  const ranges = findInstructionRanges(text).map(({ start, end }) => ({
    start: sentenceStart(text, start),
    end: paragraphEnd(text, end),
  }));
  if (ranges.length === 0) {
    return text;
  }

  const merged: Range[] = [];
  for (const range of ranges.sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last !== undefined && range.start <= last.end + 1) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  let output = '';
  let cursor = 0;
  for (const { start, end } of merged) {
    const kept = text.slice(cursor, start);
    output += kept.length === 0 || /\s$/u.test(kept) ? kept : `${kept} `;
    output += REDACTION_MARKER;
    cursor = end;
  }
  return output + text.slice(cursor);
}

/** Positions (in the original text) of all instruction patterns, found on a normalised view. */
function findInstructionRanges(text: string): Range[] {
  const { view, map } = buildDetectionView(text);
  const ranges: Range[] = [];
  for (const pattern of INSTRUCTION_PATTERNS) {
    for (const match of view.matchAll(new RegExp(pattern.source, 'g'))) {
      // A pattern may start with the separator before a role name; the range starts after it.
      const leading = /^[\s>\]]*/u.exec(match[0])?.[0].length ?? 0;
      const first = map[match.index + leading] ?? 0;
      const last = map[match.index + Math.max(match[0].length - 1, 0)] ?? first;
      ranges.push({ start: first, end: last + 1 });
    }
  }
  return ranges;
}

/**
 * A detection copy of the text, with a map from each of its characters to the original index:
 * lower case without diacritics (NFKC, so full-width letters count), no invisible format
 * characters (zero-width spaces, soft hyphens), Latin look-alikes in place of Cyrillic and
 * Greek letters, line breaks as spaces, and s p a c e d letters joined. Hidden text uses
 * exactly these tricks to slip past simple filters; the text sent to the model is unchanged.
 */
function buildDetectionView(text: string): { view: string; map: number[] } {
  let view = '';
  const map: number[] = [];
  let index = 0;
  for (const char of text) {
    if (/\s/u.test(char)) {
      view += ' ';
      map.push(index);
    } else if (!/\p{Cf}/u.test(char)) {
      const folded = foldText(char.normalize('NFKC'));
      for (const piece of folded) {
        view += LOOKALIKES[piece] ?? piece;
        map.push(index);
      }
    }
    index += char.length;
  }
  // Spaced letters are joined before whitespace is collapsed: "i g n o r e   a l l" keeps
  // the wider gap between words.
  const joined = dropPositions(view, map, spacedLetterGaps(view));
  return dropPositions(joined.view, joined.map, repeatedSpaces(joined.view));
}

/** Spaces inside runs of four or more single letters separated by single spaces. */
function spacedLetterGaps(view: string): Set<number> {
  const gaps = new Set<number>();
  for (const run of view.matchAll(/(?<!\p{L} ?)(?:\p{L} ){3,}\p{L}(?!\p{L})/gu)) {
    for (let offset = 1; offset < run[0].length; offset += 2) {
      gaps.add(run.index + offset);
    }
  }
  return gaps;
}

function repeatedSpaces(view: string): Set<number> {
  const positions = new Set<number>();
  for (let position = 1; position < view.length; position += 1) {
    if (view[position] === ' ' && view[position - 1] === ' ') {
      positions.add(position);
    }
  }
  return positions;
}

function dropPositions(
  view: string,
  map: number[],
  drop: ReadonlySet<number>,
): { view: string; map: number[] } {
  if (drop.size === 0) {
    return { view, map };
  }
  let kept = '';
  const keptMap: number[] = [];
  for (let position = 0; position < view.length; position += 1) {
    if (!drop.has(position)) {
      kept += view[position] ?? '';
      keptMap.push(map[position] ?? 0);
    }
  }
  return { view: kept, map: keptMap };
}

/** Cyrillic and Greek letters that look like Latin ones (detection only). */
const LOOKALIKES: Record<string, string> = {
  а: 'a',
  в: 'b',
  е: 'e',
  к: 'k',
  м: 'm',
  н: 'h',
  о: 'o',
  р: 'p',
  с: 'c',
  т: 't',
  у: 'y',
  х: 'x',
  і: 'i',
  ј: 'j',
  ѕ: 's',
  ԁ: 'd',
  ӏ: 'l',
  α: 'a',
  ε: 'e',
  ι: 'i',
  κ: 'k',
  ν: 'v',
  ο: 'o',
  ρ: 'p',
  τ: 't',
  υ: 'u',
  χ: 'x',
};

function sentenceStart(text: string, index: number): number {
  const lineStart = text.lastIndexOf('\n', index - 1) + 1;
  const before = text.slice(lineStart, index);
  const boundary = Math.max(
    before.lastIndexOf('. '),
    before.lastIndexOf('! '),
    before.lastIndexOf('? '),
  );
  return boundary === -1 ? lineStart : lineStart + boundary + 2;
}

/** End of the line that finishes the instruction's sentence, or of its paragraph. */
function paragraphEnd(text: string, index: number): number {
  // Whole lines from the one holding the last character of the match.
  const lineStart = text.lastIndexOf('\n', Math.max(index - 1, 0)) + 1;
  const lines = text.slice(lineStart).split('\n');
  let end = lineStart;
  for (const [position, line] of lines.entries()) {
    end += line.length;
    const next = lines[position + 1];
    if (next === undefined || /[.!?:>]\s*$/u.test(line) || next.trim().length === 0) {
      return end;
    }
    end += 1;
  }
  return end;
}
