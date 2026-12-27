import { closingEnd, firstMatch, lineEnd, match, LexError, type Lexer } from "../lexing";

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

export const rustLexer: Lexer = {
  comment(text, at) {
    const line = text.startsWith("//", at);
    if (!line && !text.startsWith("/*", at)) return null;
    return {
      end: line ? lineEnd(text, at) : blockEnd(text, at),
      counts: match(line ? DOC_LINE : DOC_BLOCK, text, at) !== null,
    };
  },
  tokenEnd(text, at) {
    const raw = match(RAW_STRING, text, at);
    return raw ? closingEnd(text, at + raw[0].length, `"${raw[1]}`) : firstMatch(ORDERED, text, at);
  },
};
