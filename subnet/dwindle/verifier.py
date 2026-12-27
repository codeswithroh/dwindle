from .crash import parse, site_file
from .lexer import LexError, count
from .models import Verdict
from .sandbox import compile_source

MAX_SOURCE_BYTES = 64_000


def observe(source, version, flags):
    output = compile_source(source, version, flags)
    return parse(output) if output else None


def crash_pattern(source, toolchains, flags):
    return tuple(site_file(observe(source, version, flags)) for version in toolchains)


def _mismatch(source, job):
    primary, *others = job.toolchains
    seen = observe(source, primary, job.flags)
    if seen is None:
        return "does not crash"
    if (seen.site, seen.queries) != (job.crash.site, job.crash.queries):
        return "crashes somewhere else"
    if seen.errors > job.crash.errors:
        return "adds new compile errors"
    if crash_pattern(source, others, job.flags) != job.pattern[1:]:
        return "behaves like a different bug on other compiler versions"
    return None


def same_crash(source, job):
    return _mismatch(source, job) is None


def verify(source, job, best_tokens):
    if len(source.encode()) > MAX_SOURCE_BYTES:
        return Verdict(False, "too large")
    try:
        tokens = count(source)
    except LexError as error:
        return Verdict(False, str(error))
    if tokens >= best_tokens:
        return Verdict(False, "not smaller than the best known program", tokens)
    reason = _mismatch(source, job)
    return Verdict(reason is None, reason or "accepted", tokens)
