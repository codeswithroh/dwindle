import re

from ..lexing import LexError, closing_end, first_match, line_end

_PREFIX = r"(?:u8|u|U|L)?"
_SUFFIX = r"(?:[^\W\d]\w*)?"
_RAW_STRING = re.compile(_PREFIX + r'R"([^\s()\\]{0,16})\(')
_STRING = re.compile(_PREFIX + r'"(?:\\.|[^"\\\n])*"' + _SUFFIX, re.S)
_CHAR = re.compile(_PREFIX + r"'(?:\\.|[^'\\\n])+'" + _SUFFIX, re.S)
_NUMBER = re.compile(r"\.?\d(?:[eEpP][+-]|'\w|[\w.])*")
_IDENT = re.compile(r"[^\W\d]\w*")
_PUNCT = re.compile(r"<=>|<<=|>>=|->\*|\.\.\.|\.\*|::|->|<<|\+\+|--|==|!=|<=|>=|&&|\|\||[-+*/%^&|]=|.", re.S)
_PREPROCESSOR = re.compile(r"#|%:|\?\?=|_Pragma\b|__pragma\b")
_ORDERED = (_STRING, _CHAR, _NUMBER, _IDENT, _PUNCT)


def comment(text, at):
    if text.startswith("//", at):
        return line_end(text, at), False
    if text.startswith("/*", at):
        end = text.find("*/", at + 2)
        if end < 0:
            raise LexError("unterminated block comment")
        return end + 2, False
    return None


def token_end(text, at):
    if _PREPROCESSOR.match(text, at):
        raise LexError("preprocessor lines are not allowed")
    raw = _RAW_STRING.match(text, at)
    if raw:
        return closing_end(text, raw.end(), f'){raw.group(1)}"')
    return first_match(_ORDERED, text, at)
