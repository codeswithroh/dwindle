import { closingEnd, firstMatch, lineEnd, match, LexError, type Lexer } from "../lexing";

const RAW_STRING = /(?:u8|u|U|L)?R"([^\s()\\]{0,16})\(/y;
const PREPROCESSOR = /#|%:|\?\?=|_Pragma\b|__pragma\b/y;
const ORDERED = [
  /(?:u8|u|U|L)?"(?:\\[\s\S]|[^"\\\n])*"(?:[\p{L}_][\p{L}\p{N}_]*)?/uy,
  /(?:u8|u|U|L)?'(?:\\[\s\S]|[^'\\\n])+'(?:[\p{L}_][\p{L}\p{N}_]*)?/uy,
  /\.?\p{Nd}(?:[eEpP][+-]|'[\p{L}\p{N}_]|[\p{L}\p{N}_.])*/uy,
  /[\p{L}_][\p{L}\p{N}_]*/uy,
  /<=>|<<=|>>=|->\*|\.\.\.|\.\*|::|->|<<|\+\+|--|==|!=|<=|>=|&&|\|\||[-+*/%^&|]=|[\s\S]/uy,
];

export const cppLexer: Lexer = {
  comment(text, at) {
    if (text.startsWith("//", at)) return { end: lineEnd(text, at), counts: false };
    if (!text.startsWith("/*", at)) return null;
    const end = text.indexOf("*/", at + 2);
    if (end < 0) throw new LexError("A block comment is never closed");
    return { end: end + 2, counts: false };
  },
  tokenEnd(text, at) {
    if (match(PREPROCESSOR, text, at)) throw new LexError("Preprocessor lines are not allowed. Paste the preprocessed program.");
    const raw = match(RAW_STRING, text, at);
    return raw ? closingEnd(text, at + raw[0].length, `)${raw[1]}"`) : firstMatch(ORDERED, text, at);
  },
};
