import pytest

from dwindle.lexer import LexError, count, tokenize


@pytest.mark.parametrize("text,expected", [
    ("fn f<'a>(x: &'a u8, y: &'a u8) {}", 20),
    ("let a = 'x'; let b = '\\n';", 10),
    (r'r"\" ; x', 3),
    ('r#"a " b"# ; x', 3),
    ("/* /* nested */ fn */ x", 1),
    ("x // comment\ny", 2),
    ("/// doc\nx", 2),
    ("1.5e3 + 0..2", 5),
    ("a::<b>()", 7),
    ('"http://x" y', 2),
])
def test_counts(text, expected):
    assert count(text) == expected, tokenize(text)


def test_lifetimes_do_not_swallow_code():
    assert "T" in tokenize("fn f<'a, T>(x: &'a T) {}")


@pytest.mark.parametrize("text", ["/* open", 'r#"open"'])
def test_unterminated_is_rejected(text):
    with pytest.raises(LexError):
        count(text)
