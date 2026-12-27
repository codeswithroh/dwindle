import re

from ..lexing import LexError, closing_end, first_match, line_end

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


def comment(text, at):
    if text.startswith("//", at):
        return line_end(text, at), bool(_DOC_LINE.match(text, at))
    if text.startswith("/*", at):
        return _block_end(text, at), bool(_DOC_BLOCK.match(text, at))
    return None


def token_end(text, at):
    raw = _RAW_STRING.match(text, at)
    if raw:
        return closing_end(text, raw.end(), '"' + raw.group(1))
    return first_match(_ORDERED, text, at)
