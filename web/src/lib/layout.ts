export interface Placed {
  text: string;
  line: number;
  column: number;
}

const INLINE_LIMIT = 10;
const INDENT = 4;
const OPENERS = new Set(["(", "[", "{"]);
const CLOSERS: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
const TIGHT_BEFORE = new Set([",", ";", ")", "]", ".", "?", "::", ":", "!"]);
const TIGHT_AFTER = new Set(["(", "[", "::", "&", "#", ".", "!"]);
const RAW_POINTERS = new Set(["const", "mut"]);
const WORD = /^[\p{L}_'][\p{L}\p{N}_]*$/u;
const KEYWORDS_BEFORE_GENERIC = new Set(["for", "as", "in", "return", "where", "="]);

function closingIndex(tokens: string[], open: number): number {
  const opener = tokens[open]!;
  let depth = 0;
  for (let i = open; i < tokens.length; i += 1) {
    if (tokens[i] === opener) depth += 1;
    if (tokens[i] === CLOSERS[opener]) depth -= 1;
    if (depth === 0) return i;
  }
  return tokens.length;
}

function inlineBraces(tokens: string[]): Set<number> {
  const inline = new Set<number>();
  tokens.forEach((token, index) => {
    if (token !== "{") return;
    const end = closingIndex(tokens, index);
    const body = tokens.slice(index + 1, end);
    if (body.length <= INLINE_LIMIT && !body.includes(";") && !body.includes("{") && !body.includes("fn")) {
      inline.add(index).add(end);
    }
  });
  return inline;
}

function angleRoles(tokens: string[]): Map<number, "open" | "close"> {
  const roles = new Map<number, "open" | "close">();
  const stack: number[] = [];
  tokens.forEach((token, index) => {
    const before = tokens[index - 1];
    const generic = before === undefined || before === "::" || KEYWORDS_BEFORE_GENERIC.has(before) ||
      (WORD.test(before) && !/^[A-Z_]{4,}$/.test(before)) || !/[\w)]/.test(before);
    if (token === "<" && generic) {
      roles.set(index, "open");
      stack.push(index);
    } else if (token === ">" && stack.length > 0) {
      roles.set(index, "close");
      stack.pop();
    }
  });
  return roles;
}

function spaced(before: string, after: string, beforeRole?: string, afterRole?: string): boolean {
  if (before === after && (before === ">" || before === "<")) return false;
  if (TIGHT_AFTER.has(before) || beforeRole === "open") return false;
  if (before === "*" && RAW_POINTERS.has(after)) return false;
  if (after === "?" && (before === ":" || before === "+")) return true;
  if (TIGHT_BEFORE.has(after) || afterRole === "close") return false;
  if (afterRole === "open") return !WORD.test(before) && before !== "::" ? true : before === "for" ? false : KEYWORDS_BEFORE_GENERIC.has(before);
  if (after === "(") return !(WORD.test(before) || beforeRole === "close" || before === "]") || before === "in";
  if (after === "[" && before === "#") return false;
  if (before === "'" || before === "?") return false;
  return true;
}

export function layout(tokens: string[], width = 56): Placed[] {
  const inline = inlineBraces(tokens);
  const angles = angleRoles(tokens);
  const placed: Placed[] = [];
  let line = 0;
  let column = 0;
  let depth = 0;
  let groups = 0;
  let fresh = true;

  const breakLine = () => {
    if (fresh) return;
    line += 1;
    fresh = true;
  };

  tokens.forEach((token, index) => {
    const before = tokens[index - 1];
    const block = !inline.has(index);
    if (token === "}" && block) {
      depth = Math.max(0, depth - 1);
      breakLine();
    }
    if (token === "where") breakLine();
    const gap = !fresh && before !== undefined && spaced(before, token, angles.get(index - 1), angles.get(index)) ? 1 : 0;
    const empties = tokens[index - 1] === "{" && token === "}";
    const lead = LEADS.has(token) ? (tokens[index + 1]?.length ?? 0) : 0;
    if (!fresh && column + gap + token.length + lead > width && !empties && !glued(tokens, index)) {
      line += 1;
      column = (depth + 1) * INDENT;
    } else if (fresh) column = depth * INDENT;
    else column += gap;
    placed.push({ text: token, line, column });
    column += token.length;
    fresh = false;

    if (OPENERS.has(token) && token !== "{") groups += 1;
    if (token === ")" || token === "]") groups = Math.max(0, groups - 1);
    const closesAttribute = token === "]" && groups === 0 && attributeStart(tokens, index);
    if (token.startsWith("//") || (token === ":" && ACCESS.has(before ?? ""))) breakLine();
    else if (token === "{" && block) {
      depth += 1;
      breakLine();
    } else if ((token === ";" && groups === 0) || (token === "}" && block && tokens[index + 1] !== ")" && tokens[index + 1] !== ";") || closesAttribute) breakLine();
    else if (token === "}" && !block && startsItem(tokens[index + 1])) breakLine();
  });
  return placed;
}

const ACCESS = new Set(["public", "private", "protected"]);
const LEADS = new Set(["&", "'", ".", "::"]);

function glued(tokens: string[], index: number): boolean {
  const token = tokens[index]!;
  return TIGHT_BEFORE.has(token) || tokens[index - 1] === "." || tokens[index - 1] === "::" || token === "(";
}

const ITEMS = new Set(["fn", "struct", "enum", "trait", "impl", "pub", "const", "type", "static", "#", "use"]);

function startsItem(token: string | undefined): boolean {
  return token !== undefined && ITEMS.has(token);
}

function attributeStart(tokens: string[], close: number): boolean {
  let depth = 0;
  for (let i = close; i >= 0; i -= 1) {
    if (tokens[i] === "]") depth += 1;
    if (tokens[i] === "[") depth -= 1;
    if (depth === 0) return tokens[i - 1] === "#" || (tokens[i - 1] === "!" && tokens[i - 2] === "#");
  }
  return false;
}

export function render(tokens: string[], width?: number): string {
  const lines: string[] = [];
  for (const { text, line, column } of layout(tokens, width)) {
    lines[line] = (lines[line] ?? "").padEnd(column) + text;
  }
  return lines.join("\n") + "\n";
}
