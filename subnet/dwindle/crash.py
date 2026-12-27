import json
import re

from .models import Crash

_LOCATION = r"(?:/\S+/)?compiler/(rustc_\w+/src/[^: \n]+:\d+)"
_COMPILER_SITE = re.compile(_LOCATION)
_PANIC_SITE = re.compile(rf"thread '[^']*' (?:\(\d+\) )?panicked at {_LOCATION}")
_QUERY = re.compile(r"#\d+ \[(\w+)\]")
_INTERNAL = "error: internal compiler error"
QUERY_DEPTH = 1


def _split(output):
    diagnostics, text = [], []
    for line in output.splitlines():
        if not line.startswith("{"):
            text.append(line)
            continue
        try:
            diagnostics.append(json.loads(line))
        except ValueError:
            continue
    return diagnostics, text


def _first(pattern, lines):
    return next((match.group(1) for match in map(pattern.match, lines) if match), None)


def _is_summary(diagnostic):
    return diagnostic["message"].startswith("aborting due") and not diagnostic["spans"]


def parse(output):
    diagnostics, text = _split(output)
    reported = [d["message"] for d in diagnostics if d["level"] == _INTERNAL]
    site = _first(_COMPILER_SITE, reported) or _first(_PANIC_SITE, text)
    if site is None:
        return None
    queries = tuple(match.group(1) for match in map(_QUERY.match, text) if match)
    errors = sum(1 for d in diagnostics if d["level"] == "error" and not _is_summary(d))
    return Crash(site, queries[:QUERY_DEPTH], errors)


def site_file(crash):
    return crash.site.rsplit(":", 1)[0] if crash else "-"
