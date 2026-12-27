import json
import os
import re
from pathlib import Path

from ..crash import Crash

_LOCATION = r"(?:/\S+/)?compiler/(rustc_\w+/src/[^: \n]+:\d+)"
_COMPILER_SITE = re.compile(_LOCATION)
_PANIC_SITE = re.compile(rf"thread '[^']*' (?:\(\d+\) )?panicked at {_LOCATION}")
_QUERY = re.compile(r"#\d+ \[(\w+)\]")
_INTERNAL = "error: internal compiler error"
QUERY_DEPTH = 1
RUSTUP_HOME = Path(os.environ.get("RUSTUP_HOME", Path.home() / ".rustup"))
TARGET = "x86_64-unknown-linux-gnu"

NAME = "rustc"
LANGUAGE = "rust"
VERSIONS = ("1.101.0", "1.88.0", "1.93.0", "1.98.0")
TAGS = ("rust", "rs")
REPOSITORY = "rust-lang/rust"
ORIGIN = "{}"
FILE = "x.rs"
ENVIRONMENT = {"RUSTC_BOOTSTRAP": "1", "RUSTC_ICE": "0", "RUST_BACKTRACE": "0"}
MEMORY_BYTES = 4 * 1024**3
OUTPUT = slice(200_000)


def root(version):
    return RUSTUP_HOME / "toolchains" / f"{version}-{TARGET}"


def install_hint(version):
    return f"rustup toolchain install {version} --profile minimal"


def arguments(flags, source):
    return ["bin/rustc", *flags, "--error-format=json", "--crate-name", "x", "--out-dir", "/tmp", source]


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


def parse(output, crashed):
    diagnostics, text = _split(output)
    reported = [d["message"] for d in diagnostics if d["level"] == _INTERNAL]
    site = _first(_COMPILER_SITE, reported) or _first(_PANIC_SITE, text)
    if site is None:
        return None
    queries = tuple(match.group(1) for match in map(_QUERY.match, text) if match)
    errors = sum(1 for d in diagnostics if d["level"] == "error" and not _is_summary(d))
    return Crash(site, queries[:QUERY_DEPTH], errors)


def landmark(crash):
    return crash.site.rsplit(":", 1)[0]
