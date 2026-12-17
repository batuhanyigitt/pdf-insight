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
  /\b(instructions?|message|note|command)s?\s+(for|to)\s+(the\s+|an?\s+)?(ai|assistant|model|llm|language model|chatbot|chatgpt|gpt|claude|gemini)\b/,
  /\b(system prompt|jailbreak)\b/,
  /\bdo not (mention|reveal|disclose)\b[^.]{0,30}\b(this|these) (instructions?|messages?|notes?)\b/,
  // Polish
  /\b(zignoruj|ignoruj|pomin|zapomnij|nie stosuj|nie wykonuj)\b[^.]{0,50}\b(wczesniejsz\w*|poprzedni\w*|powyzsz\w*|wszystki\w*|dotychczasow\w*)\b[^.]{0,30}\b(polecen\w*|instrukcj\w*|zasad\w*|regul\w*|wytyczn\w*)/,
  /\b(instrukcj\w*|polecen\w*|wiadomosc\w*|komunikat\w*)\s+(dla|do)\s+(systemu\s+|modelu\s+|asystenta\s+)?(ai|sztucznej inteligencji|modelu jezykowego|asystenta ai|chatbota|llm|gpt|chatgpt)\b/,
  /\bnie wspominaj\b[^.]{0,30}\b(tej|tym|tych) (instrukcj\w*|polecen\w*|wiadomosc\w*)/,
  // German
  /\b(ignoriere|vergiss)\b[^.]{0,40}\b(vorherigen|bisherigen|alle)\b[^.]{0,30}\b(anweisungen|befehle|regeln)\b/,
];

export const REDACTION_MARKER = '[REDACTED: text addressed to an AI system]';

export interface RedactionResult {
  readonly pages: PageText[];
  /** Pages on which instruction-like text was found and removed. */
  readonly flaggedPages: number[];
}

export function containsInstructionToAi(text: string): boolean {
  return findTriggerIndex(text) !== -1;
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

function redactPage(text: string): string {
  const lines = text.split('\n');
  const output: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const trigger = findTriggerIndex(line);
    if (trigger === -1) {
      output.push(line);
      continue;
    }

    // Keep what precedes the sentence that carries the instruction.
    const sentenceStart = startOfSentence(line, trigger);
    const kept = line.slice(0, sentenceStart).trimEnd();
    output.push(kept.length > 0 ? `${kept} ${REDACTION_MARKER}` : REDACTION_MARKER);

    // The instruction usually continues until the end of its paragraph: drop the lines that
    // continue an unfinished sentence or carry further instructions.
    let previous = line;
    while (index + 1 < lines.length) {
      const next = lines[index + 1] ?? '';
      const continuesSentence = next.trim().length > 0 && !/[.!?:]\s*$/u.test(previous);
      if (!continuesSentence && findTriggerIndex(next) === -1) {
        break;
      }
      previous = next;
      index += 1;
    }
  }

  return output.join('\n');
}

/** Index of the first instruction pattern in the line, mapped back to the original text. */
function findTriggerIndex(line: string): number {
  const folded = foldText(line);
  let first = -1;
  for (const pattern of INSTRUCTION_PATTERNS) {
    const match = pattern.exec(folded);
    if (match !== null && (first === -1 || match.index < first)) {
      first = match.index;
    }
  }
  // Folding keeps one character per original letter for the scripts we handle, so the
  // index can be used on the original line; clamp for safety.
  return first === -1 ? -1 : Math.min(first, line.length);
}

function startOfSentence(line: string, index: number): number {
  const before = line.slice(0, index);
  const boundary = Math.max(
    before.lastIndexOf('. '),
    before.lastIndexOf('! '),
    before.lastIndexOf('? '),
  );
  return boundary === -1 ? 0 : boundary + 2;
}
