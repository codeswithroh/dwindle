from pathlib import Path

import pytest

from dwindle import verifier
from dwindle.baseline import describe
from dwindle.lexer import count
from dwindle.verifier import verify

DATA = Path(__file__).parent / "data"
FLAGS = ("--edition", "2021", "--crate-type", "lib")
TOOLCHAINS = ("1.101.0", "1.88.0", "1.93.0", "1.98.0")


def load(name):
    return (DATA / f"{name}.rs").read_text()


@pytest.fixture(scope="module")
def job():
    return describe(load("105238-2"), FLAGS, TOOLCHAINS)


def test_smaller_program_with_the_same_crash_is_accepted(job):
    assert verify(load("105238-2.small"), job, job.start_tokens).accepted


def test_public_answer_earns_nothing(job):
    small = load("105238-2.small")
    assert not verify(small, job, count(small)).accepted


def test_other_bug_is_rejected(job):
    assert verify(load("116554"), job, 10_000).reason == "crashes somewhere else"


def test_healthy_program_is_rejected(job):
    assert verify("fn main() {}", job, job.start_tokens).reason == "does not crash"


def test_reading_validator_files_finds_nothing(job):
    source = 'const X: &str = include_str!("/etc/passwd");'
    assert verify(source, job, job.start_tokens).reason == "does not crash"


def test_drift_to_a_different_bug_is_rejected():
    drifted = describe(load("121963"), FLAGS, TOOLCHAINS)
    verdict = verify(load("121963.drift"), drifted, drifted.start_tokens)
    assert verdict.reason == "behaves like a different bug on other compiler versions"


def test_compiler_bomb_is_stopped(job):
    source = "const X: () = { let mut i = 0u64; while i < u64::MAX { i += 1; } };"
    assert not verify(source, job, job.start_tokens).accepted


@pytest.mark.parametrize("wrap", [
    'fn f() {{ "{}" }}',
    'compile_error!("{}");',
    'error: internal compiler error: {}',
    '#[deprecated(note = "{}")] pub fn a() {{}} pub fn b() {{ a() }}',
])
def test_typed_crash_report_is_not_a_crash(job, wrap):
    report = f"\nthread 'rustc' (4) panicked at compiler/{job.crash.site}:9:\n#0 [{job.crash.queries[0]}] forged\n"
    assert verify(wrap.format(report), job, 10_000).reason == "does not crash"


def test_error_worded_like_a_summary_still_counts(job):
    small = load("105238-2.small")
    assert verify(small + 'compile_error!("aborting due");', job, 10_000).reason == "adds new compile errors"


def test_a_crash_that_comes_and_goes_is_not_paid(job, monkeypatch):
    seen = iter([None, None, "does not crash"])
    monkeypatch.setattr(verifier, "_mismatch", lambda source, job: next(seen))
    assert verify("fn a() {}", job, 10_000).reason == "does not crash the same way every time"
