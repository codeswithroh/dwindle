from dataclasses import dataclass
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import json
import re

from .baseline import NotReproducible, describe
from .build_jobs import compiler_flags, without_comments
from .compilers import COMPILERS
from .lexer import LexError
from .models import Job

_LINK = re.compile(r"(?:github\.com/)?([\w.-]+/[\w.-]+)(?:/issues/|#)(\d+)$")
_FENCE = re.compile(r"^[ \t]*(`{3,})[ \t]*([\w+]*)[^\n]*\n(.*?)^[ \t]*\1", re.M | re.S)
_STANDARD = re.compile(r"-std=(?:c|gnu)\+\+\w+")
_SUFFIXES = {compiler: {f".{tag}" for tag in compiler.TAGS} for compiler in COMPILERS}
TIMEOUT = 30


@dataclass(frozen=True)
class Program:
    compiler: object
    text: str
    origin: str


def _compiler_for(tag):
    return next((compiler for compiler in COMPILERS if tag.lower() in compiler.TAGS), None)


def _home_of(repository):
    return next((compiler for compiler in COMPILERS if compiler.REPOSITORY == repository), None)


def _with_standard(text, body):
    standard = _STANDARD.search(body)
    return f"//@ compile-flags: {standard[0]}\n{text}" if standard and "compile-flags" not in text else text


def programs_in(body, repository, number):
    home = _home_of(repository)
    origin = home.ORIGIN.format(number) if home else f"{repository}#{number}"
    blocks = [(_compiler_for(tag) or (home if not tag else None), text) for _, tag, text in _FENCE.findall(body.replace("\r", ""))]
    return [Program(compiler, _with_standard(text, body), origin) for compiler, text in blocks if compiler]


def _from_issue(repository, number):
    request = Request(f"https://api.github.com/repos/{repository}/issues/{number}", headers={"Accept": "application/vnd.github+json"})
    try:
        with urlopen(request, timeout=TIMEOUT) as response:
            return programs_in(json.load(response)["body"] or "", repository, number)
    except HTTPError as error:
        raise NotReproducible(f"GitHub answered {error.code} for {repository}#{number}") from None


def _from_file(path):
    compiler = next((compiler for compiler, suffixes in _SUFFIXES.items() if path.suffix in suffixes), None)
    if compiler is None:
        raise NotReproducible(f"{path} is neither a Rust nor a C++ file")
    return [Program(compiler, path.read_text(), path.stem)]


def read(reference):
    link = _LINK.search(reference)
    return _from_file(Path(reference)) if Path(reference).exists() or not link else _from_issue(*link.groups())


def to_job(program) -> Job:
    flags = compiler_flags(program.text, program.compiler.LANGUAGE)
    return describe(without_comments(program.text), flags, program.compiler.VERSIONS, program.origin)


def first_job(programs):
    reasons = []
    for program in programs:
        try:
            return to_job(program)
        except (NotReproducible, LexError) as reason:
            reasons.append(str(reason))
    raise NotReproducible("; ".join(reasons) or "no Rust or C++ program found")
