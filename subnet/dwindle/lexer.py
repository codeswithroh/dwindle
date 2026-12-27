import re

_SPACE = re.compile(r"\s+")
_RAW_STRING = re.compile(r'(?:b|c)?r(#*)"')
_STRING = re.compile(r'(?:b|c)?"(?:\\.|[^"\\])*"', re.S)
_CHAR = re.compile(r"b?'(?:\\(?:u\{[^}]*\}|x[0-9a-fA-F]{2}|.)|[^'\\])'", re.S)
_LIFETIME = re.compile(r"'(?:r#)?[^\W\d]\w*")
_NUMBER = re.compile(r"\d\w*(?:\.\d\w*)?(?:(?<=[eE])[+-]\d\w*)?")
_IDENT = re.compile(r"(?:r#)?[^\W\d]\w*")
_PUNCT = re.compile(r"<<=|>>=|\.\.\.|\.\.=|::|->|=>|==|!=|<=|>=|&&|\|\||\.\.|[-+*/%^&|]=|.", re.S)
_DOC_LINE = re.compile(r"//(?:/(?!/)|!)")
_DOC_BLOCK = re.compile(r"/\*(?:\*(?![*/])|!)")
_ORDERED = (_STRING, _CHAR, _LIFETIME, _NUMBER, _IDENT, _PUNCT)


class LexError(ValueError):
    pass


def _block_end(text, start):
    depth, i = 0, start
    while i < len(text):
        pair = text[i:i + 2]
        if pair == "/*":
            depth, i = depth + 1, i + 2
        elif pair == "*/":
            depth, i = depth - 1, i + 2
            if depth == 0:
                return i
        else:
            i += 1
    raise LexError("unterminated block comment")


def _line_end(text, start):
    end = text.find("\n", start)
    return len(text) if end < 0 else end


def _raw_end(text, match):
    closing = '"' + match.group(1)
    end = text.find(closing, match.end())
    if end < 0:
        raise LexError("unterminated raw string")
    return end + len(closing)


def tokenize(text):
    tokens, i = [], 0
    while i < len(text):
        space = _SPACE.match(text, i)
        if space:
            i = space.end()
            continue
        if text.startswith(("//", "/*"), i):
            line = text.startswith("//", i)
            doc = (_DOC_LINE if line else _DOC_BLOCK).match(text, i)
            end = _line_end(text, i) if line else _block_end(text, i)
            if doc:
                tokens.append(text[i:end])
            i = end
            continue
        raw = _RAW_STRING.match(text, i)
        if raw:
            end = _raw_end(text, raw)
        else:
            end = next(m.end() for p in _ORDERED if (m := p.match(text, i)))
        tokens.append(text[i:end])
        i = end
    return tokens


def count(text):
    return len(tokenize(text))
