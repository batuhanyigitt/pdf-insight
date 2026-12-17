/**
 * Splits pretty-printed JSON into tokens for syntax colouring. Rendering tokens as React
 * children (never as HTML) keeps the viewer safe from markup inside document text.
 */
export type JsonTokenKind = 'key' | 'string' | 'number' | 'literal' | 'punctuation' | 'space';

export interface JsonToken {
  readonly kind: JsonTokenKind;
  readonly text: string;
}

const TOKEN_PATTERN =
  /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(true|false|null)|([{}[\],:])|(\s+)/gy;

export function tokenizeJson(json: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  TOKEN_PATTERN.lastIndex = 0;

  while (TOKEN_PATTERN.lastIndex < json.length) {
    const start = TOKEN_PATTERN.lastIndex;
    const match = TOKEN_PATTERN.exec(json);
    if (match === null) {
      // Unknown character: keep it as punctuation so the output always equals the input.
      tokens.push({ kind: 'punctuation', text: json.charAt(start) });
      TOKEN_PATTERN.lastIndex = start + 1;
      continue;
    }

    const [, quoted, colon, number, literal, punctuation, space] = match;
    if (quoted !== undefined) {
      tokens.push({ kind: colon === undefined ? 'string' : 'key', text: quoted });
      if (colon !== undefined) {
        tokens.push({ kind: 'punctuation', text: colon });
      }
    } else if (number !== undefined) {
      tokens.push({ kind: 'number', text: number });
    } else if (literal !== undefined) {
      tokens.push({ kind: 'literal', text: literal });
    } else if (punctuation !== undefined) {
      tokens.push({ kind: 'punctuation', text: punctuation });
    } else if (space !== undefined) {
      tokens.push({ kind: 'space', text: space });
    }
  }

  return tokens;
}
