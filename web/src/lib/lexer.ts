const SPACE = /\s+/y;
const RAW_STRING = /(?:b|c)?r(#*)"/y;
const DOC_LINE = /\/\/(?:\/(?!\/)|!)/y;
const DOC_BLOCK = /\/\*(?:\*(?![*/])|!)/y;
const ORDERED = [
  /(?:b|c)?"(?:\\[\s\S]|[^"\\])*"/y,
  /b?'(?:\\(?:u\{[^}]*\}|x[0-9a-fA-F]{2}|[\s\S])|[^'\\])'/y,
  /'(?:r#)?[\p{L}_][\p{L}\p{N}_]*/uy,
  /\p{Nd}[\p{L}\p{N}_]*(?:\.\p{Nd}[\p{L}\p{N}_]*)?(?:(?<=[eE])[+-]\p{Nd}[\p{L}\p{N}_]*)?/uy,
  /(?:r#)?[\p{L}_][\p{L}\p{N}_]*/uy,
  /<<=|>>=|\.\.\.|\.\.=|::|->|=>|==|!=|<=|>=|&&|\|\||\.\.|[-+*/%^&|]=|[\s\S]/uy,
];

export class LexError extends Error {}

function match(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

function blockEnd(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length; ) {
    const pair = text.slice(i, i + 2);
    if (pair === "/*") {
      depth += 1;
      i += 2;
    } else if (pair === "*/") {
      depth -= 1;
      i += 2;
      if (depth === 0) return i;
    } else i += 1;
  }
  throw new LexError("A block comment is never closed");
}

function lineEnd(text: string, start: number): number {
  const end = text.indexOf("\n", start);
  return end < 0 ? text.length : end;
}

function rawEnd(text: string, raw: RegExpExecArray): number {
  const closing = `"${raw[1]}`;
  const end = text.indexOf(closing, raw.index + raw[0].length);
  if (end < 0) throw new LexError("A raw string is never closed");
  return end + closing.length;
}

function tokenEnd(text: string, at: number): number {
  const raw = match(RAW_STRING, text, at);
  if (raw) return rawEnd(text, raw);
  for (const pattern of ORDERED) {
    const found = match(pattern, text, at);
    if (found) return at + found[0].length;
  }
  return at + 1;
}

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (let i = 0; i < text.length; ) {
    const space = match(SPACE, text, i);
    if (space) {
      i += space[0].length;
      continue;
    }
    const line = text.startsWith("//", i);
    if (line || text.startsWith("/*", i)) {
      const end = line ? lineEnd(text, i) : blockEnd(text, i);
      if (match(line ? DOC_LINE : DOC_BLOCK, text, i)) tokens.push(text.slice(i, end));
      i = end;
      continue;
    }
    const end = tokenEnd(text, i);
    tokens.push(text.slice(i, end));
    i = end;
  }
  return tokens;
}
