import re

SPACE = re.compile(r"\s+")


class LexError(ValueError):
    pass


def line_end(text, start):
    end = text.find("\n", start)
    return len(text) if end < 0 else end


def closing_end(text, start, closing):
    end = text.find(closing, start)
    if end < 0:
        raise LexError("unterminated raw string")
    return end + len(closing)


def first_match(patterns, text, at):
    return next(match.end() for pattern in patterns if (match := pattern.match(text, at)))


def scan(text, comment, token_end):
    at = 0
    while at < len(text):
        space = SPACE.match(text, at)
        if space:
            at = space.end()
            continue
        skipped = comment(text, at)
        if skipped:
            end, counts = skipped
            if counts:
                yield at, end
            at = end
            continue
        end = token_end(text, at)
        yield at, end
        at = end


def is_split_shift(text, before, span):
    return before is not None and before[1] == span[0] and text[before[0]:span[1]] in ("<<", ">>")


def join(text, spans):
    parts, before = [], None
    for span in spans:
        if before and not is_split_shift(text, before, span):
            parts.append(" ")
        parts.append(text[slice(*span)])
        before = span
    return "".join(parts)
