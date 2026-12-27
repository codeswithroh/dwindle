from dwindle.hunt import cuts, shrink
from dwindle.models import Verdict


class Job:
    id = "job"
    language = "rust"


def needs(*words):
    def check(source, job, best):
        tokens = source.split()
        balanced = tokens.count("{") == tokens.count("}")
        return Verdict(balanced and all(word in tokens for word in words), "test", len(tokens))
    return check


def test_shrink_keeps_only_what_the_crash_needs():
    source = "fn a() { one(); two(); } fn b() { three(); } struct C;"
    assert sorted(shrink(source, Job, 99, needs("two", "C")).split()) == ["C", "two"]


def test_shrink_reports_nothing_when_nothing_is_smaller():
    assert shrink("two C", Job, 2, needs("two", "C")) is None


def test_cuts_never_repeat():
    found = list(cuts("a { b ( c ) } ; d".split()))
    assert len(found) == len(set(found))
