from pathlib import Path
import logging
import subprocess
import tempfile

from .compilers import compiler
from .lexer import LexError, count, tokenize
from .verifier import verify

log = logging.getLogger("dwindle.hunt")
PAIRS = {"(": ")", "[": "]", "{": "}"}
SOLVER_SECONDS = 1_800


def _groups(tokens):
    stack = []
    for index, token in enumerate(tokens):
        if token in PAIRS:
            stack.append(index)
        elif stack and token == PAIRS[tokens[stack[-1]]]:
            start = stack.pop()
            yield ((start, index + 1),)
            if index - start > 1:
                yield ((start + 1, index),)
                yield (start, start + 1), (index, index + 1)


def _items(tokens):
    start, depth = 0, 0
    for index, token in enumerate(tokens):
        depth += (token in PAIRS) - (token in PAIRS.values())
        if depth == 0 and token in (";", "}", ","):
            yield ((start, index + 1),)
            start = index + 1


def _windows(tokens):
    size = len(tokens) // 2
    while size:
        yield from (((start, start + size),) for start in range(0, len(tokens), size))
        size //= 2


def _size(cut):
    return sum(end - start for start, end in cut)


def _without(tokens, cut):
    gone = {index for start, end in cut for index in range(start, end)}
    return [token for index, token in enumerate(tokens) if index not in gone]


def cuts(tokens):
    seen = set()
    for family in (_items, _groups, _windows):
        for cut in sorted(family(tokens), key=_size, reverse=True):
            if cut not in seen:
                seen.add(cut)
                yield cut


def shrink(source, job, best_tokens, check=verify):
    tokens, improved = tokenize(source, job.language), True
    while improved:
        improved = False
        for cut in cuts(tokens):
            candidate = _without(tokens, cut)
            if check(" ".join(candidate), job, len(tokens)).accepted:
                tokens, improved = candidate, True
                log.info("%s is down to %s tokens", job.id, len(tokens))
                break
    return " ".join(tokens) if len(tokens) < best_tokens else None


def ask(command, source, job, best_tokens):
    with tempfile.TemporaryDirectory(prefix="dwindle-hunt-") as directory:
        program = Path(directory) / compiler(job.toolchains[0]).FILE
        program.write_text(source)
        subprocess.run([*command, str(program)], check=False, timeout=SOLVER_SECONDS)
        answer = program.read_text()
    return answer if _smaller(answer, job, best_tokens) else None


def _smaller(answer, job, best_tokens):
    try:
        return count(answer, job.language) < best_tokens and verify(answer, job, best_tokens).accepted
    except LexError:
        return False


def hunt(jobs, ledger, solver=None):
    for job in sorted(jobs.values(), key=ledger.best_tokens, reverse=True):
        best = ledger.best_tokens(job)
        source = ledger.best_source(job)
        found = ask(solver, source, job, best) if solver else shrink(source, job, best)
        log.info("%s: %s", job.id, f"{best} to {count(found, job.language)} tokens" if found else f"still {best} tokens")
        if found:
            yield job, found
