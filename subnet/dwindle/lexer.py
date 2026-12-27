from .compilers import cpp_lexer, rust_lexer
from .lexing import LexError, join, scan

RUST = "rust"
CPP = "c++"
_LEXERS = {RUST: rust_lexer, CPP: cpp_lexer}

__all__ = ["CPP", "LexError", "RUST", "count", "normalize", "tokenize"]


def _spans(text, language):
    lexer = _LEXERS[language]
    return list(scan(text, lexer.comment, lexer.token_end))


def tokenize(text, language=RUST):
    return [text[slice(*span)] for span in _spans(text, language)]


def count(text, language=RUST):
    return len(_spans(text, language))


def normalize(text, language=RUST):
    return join(text, _spans(text, language))
