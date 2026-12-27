import re

from .models import Crash

_SITE = re.compile(r"compiler/(rustc_\w+/src/[^: \n]+:\d+)")
_QUERY = re.compile(r"^#\d+ \[(\w+)\]", re.M)
_ERROR = re.compile(r"^error(?:\[E\d+\])?:")
_NOT_SOURCE_ERRORS = ("internal compiler error", "aborting due", "the compiler unexpectedly panicked")
QUERY_DEPTH = 1


def _site(output):
    for line in output.splitlines():
        if "panicked at" in line or "internal compiler error" in line:
            match = _SITE.search(line)
            if match:
                return match.group(1)
    return None


def parse(output):
    site = _site(output)
    if site is None:
        return None
    errors = sum(
        1 for line in output.splitlines()
        if _ERROR.match(line) and not any(text in line for text in _NOT_SOURCE_ERRORS)
    )
    return Crash(site, tuple(_QUERY.findall(output)[:QUERY_DEPTH]), errors)


def site_file(crash):
    return crash.site.rsplit(":", 1)[0] if crash else "-"
