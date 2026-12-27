const SPACE = /\s+/y;

export class LexError extends Error {}

export type Skipped = { end: number; counts: boolean } | null;

export interface Lexer {
  comment: (text: string, at: number) => Skipped;
  tokenEnd: (text: string, at: number) => number;
}

export function match(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

export function lineEnd(text: string, start: number): number {
  const end = text.indexOf("\n", start);
  return end < 0 ? text.length : end;
}

export function closingEnd(text: string, start: number, closing: string): number {
  const end = text.indexOf(closing, start);
  if (end < 0) throw new LexError("A raw string is never closed");
  return end + closing.length;
}

export function firstMatch(patterns: RegExp[], text: string, at: number): number {
  for (const pattern of patterns) {
    const found = match(pattern, text, at);
    if (found) return at + found[0].length;
  }
  return at + 1;
}

export function scan(text: string, { comment, tokenEnd }: Lexer): string[] {
  const tokens: string[] = [];
  for (let at = 0; at < text.length; ) {
    const space = match(SPACE, text, at);
    if (space) {
      at += space[0].length;
      continue;
    }
    const skipped = comment(text, at);
    const end = skipped?.end ?? tokenEnd(text, at);
    if (!skipped || skipped.counts) tokens.push(text.slice(at, end));
    at = end;
  }
  return tokens;
}
