from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile

from .compilers import compiler
from .lexer import CPP, RUST, count
from .models import Job
from .sandbox import observe
from .verifier import crash_pattern, landmark, same_crash, verify

REDUCER_TIMEOUT = 1_800
REPEATS = 8


class NotReproducible(ValueError):
    pass


def _check_command(job_file):
    return [sys.executable, "-I", "-m", "dwindle.check", str(job_file)]


def _treereduce(workdir, source, job_file, environment, job):
    target = workdir / "tree.rs"
    subprocess.run(
        ["treereduce-rust", "-q", "-q", "-j", "1", "--slow", "-s", str(source), "-o", str(target), "--",
         *_check_command(job_file), "@@.rs"],
        cwd=workdir, env=environment, capture_output=True, timeout=REDUCER_TIMEOUT,
    )
    return target if target.exists() else source


def _cvise(workdir, source, job_file, environment, job):
    check_file = compiler(job.toolchains[0]).FILE
    area = workdir / "cvise"
    area.mkdir()
    shutil.copy(source, area / check_file)
    script = area / "check.sh"
    command = " ".join(_check_command(job_file))
    script.write_text(f"#!/bin/sh\nexec {command} {check_file}\n")
    script.chmod(0o755)
    subprocess.run(
        ["cvise", "--n", "1", "--no-timing", "./check.sh", check_file],
        cwd=area, env=environment, capture_output=True, timeout=REDUCER_TIMEOUT,
    )
    return area / check_file


def _always_the_same(source, job):
    return all(same_crash(source, job) for _ in range(REPEATS))


def describe(source, flags, toolchains, origin=""):
    crash = observe(source, toolchains[0], flags)
    if crash is None:
        raise NotReproducible(f"{origin or 'program'} does not crash {compiler(toolchains[0]).NAME} {toolchains[0]}")
    tokens = count(source, compiler(toolchains[0]).LANGUAGE)
    pattern = (landmark(crash, toolchains[0]), *crash_pattern(source, toolchains[1:], flags))
    job = Job(source, tuple(flags), tuple(toolchains), crash, pattern, tokens, tokens, source, origin)
    if not _always_the_same(source, job):
        raise NotReproducible(f"{origin or 'program'} does not crash the same way every time")
    return job


_REDUCERS = {RUST: (_treereduce, _cvise), CPP: (_cvise,)}


def with_baseline(job):
    best = job.source
    with tempfile.TemporaryDirectory(prefix="dwindle-base-") as directory:
        workdir = Path(directory)
        original, job_file = workdir / "in.rs", workdir / "job.json"
        original.write_text(job.source)
        job_file.write_text(json.dumps(job.to_dict()))
        environment = dict(os.environ)
        for reducer in _REDUCERS[job.language]:
            candidate = reducer(workdir, original, job_file, environment, job).read_text()
            if verify(candidate, job, count(best, job.language)).accepted:
                best = candidate
    return Job.from_dict({**job.to_dict(), "baseline_tokens": count(best, job.language), "baseline_source": best})
