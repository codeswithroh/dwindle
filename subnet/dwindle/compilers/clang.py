import os
import re
from pathlib import Path

from ..crash import Crash

_FRAME = re.compile(r"^(\d+) +\S+ +0x[0-9a-f]+(?: (.*) \+ \d+)?$")
_ERROR = re.compile(r"^(?:fatal )?error: ")
_PLUMBING = re.compile(r"PrintStackTrace|SignalHandler|RunSignalHandlers|CrashRecovery|report_fatal_error|report_bad_alloc|llvm_unreachable")
_TOOLCHAIN = "clang "
FRAME_DEPTH = 2
CLANG_HOME = Path(os.environ.get("DWINDLE_HOME", Path.home() / ".dwindle")) / "clang"

NAME = "clang"
LANGUAGE = "c++"
VERSIONS = ("clang 23.1.7", "clang 19.1.7", "clang 21.1.8", "clang 22.1.8")
TAGS = ("cpp", "c++", "cc", "cxx")
REPOSITORY = "llvm/llvm-project"
ORIGIN = "llvm-{}"
FILE = "x.cpp"
ENVIRONMENT = {}
MEMORY_BYTES = 2 * 1024**3
OUTPUT = slice(-200_000, None)


def handles(toolchain):
    return toolchain.startswith(_TOOLCHAIN)


def _number(toolchain):
    return toolchain.removeprefix(_TOOLCHAIN)


def root(toolchain):
    return CLANG_HOME / _number(toolchain)


def install_hint(toolchain):
    return f"./setup.sh, which installs Clang {_number(toolchain)}"


def arguments(flags, source):
    return [
        "bin/clang", "-cc1", "-emit-obj", "-o", "/dev/null", "-fcxx-exceptions", "-fexceptions",
        "-fno-caret-diagnostics", "-fno-show-source-location", *flags, "-x", "c++", source,
    ]


def _plain(symbol):
    depth, kept = 0, []
    for character in symbol:
        depth += character in "<("
        if depth == 0:
            kept.append(character)
        depth -= character in ">)"
    return "".join(kept).strip().split(" ")[-1]


def _symbol(text):
    named = text.replace("(anonymous namespace)", "anonymous").replace("operator()", "operator_call")
    return _plain(named)


def _dump(lines):
    last = max((index for index, line in enumerate(lines) if (frame := _FRAME.match(line)) and frame[1] == "0"), default=None)
    return [] if last is None else [frame[2] for line in lines[last:] if (frame := _FRAME.match(line)) and frame[2]]


def _own_frames(frames):
    symbols = [_symbol(frame) for frame in frames if not _PLUMBING.search(frame)]
    own = [symbol for symbol in symbols if "::" in symbol and not symbol.startswith(("/", "std::"))]
    return [symbol for index, symbol in enumerate(own) if index == 0 or symbol != own[index - 1]]


def parse(output, crashed):
    lines = output.splitlines()
    frames = _own_frames(_dump(lines)) if crashed else []
    if not frames:
        return None
    errors = sum(1 for line in lines if _ERROR.match(line))
    return Crash(frames[0], tuple(frames[1:FRAME_DEPTH]), errors)


def landmark(crash):
    return crash.site
