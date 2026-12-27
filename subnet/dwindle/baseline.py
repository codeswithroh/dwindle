from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile

from .crash import site_file
from .lexer import count
from .models import Job
from .verifier import crash_pattern, observe, verify

CHECK_FILE = "x.rs"
REDUCER_TIMEOUT = 1_800


class NotReproducible(ValueError):
    pass


def _check_command(job_file):
    return [sys.executable, "-I", "-m", "dwindle.check", str(job_file)]


def _treereduce(workdir, source, job_file, environment):
    target = workdir / "tree.rs"
    subprocess.run(
        ["treereduce-rust", "-q", "-q", "-j", "1", "--slow", "-s", str(source), "-o", str(target), "--",
         *_check_command(job_file), "@@.rs"],
        cwd=workdir, env=environment, capture_output=True, timeout=REDUCER_TIMEOUT,
    )
    return target if target.exists() else source


def _cvise(workdir, source, job_file, environment):
    area = workdir / "cvise"
    area.mkdir()
    shutil.copy(source, area / CHECK_FILE)
    script = area / "check.sh"
    command = " ".join(_check_command(job_file))
    script.write_text(f"#!/bin/sh\nexec {command} {CHECK_FILE}\n")
    script.chmod(0o755)
    subprocess.run(
        ["cvise", "--n", "1", "--no-timing", "./check.sh", CHECK_FILE],
        cwd=area, env=environment, capture_output=True, timeout=REDUCER_TIMEOUT,
    )
    return area / CHECK_FILE


def describe(source, flags, toolchains, origin=""):
    crash = observe(source, toolchains[0], flags)
    if crash is None:
        raise NotReproducible(f"{origin or 'program'} does not crash rustc {toolchains[0]}")
    tokens = count(source)
    pattern = (site_file(crash), *crash_pattern(source, toolchains[1:], flags))
    return Job(source, tuple(flags), tuple(toolchains), crash, pattern, tokens, tokens, source, origin)


def with_baseline(job):
    best = job.source
    with tempfile.TemporaryDirectory(prefix="dwindle-base-") as directory:
        workdir = Path(directory)
        original, job_file = workdir / "in.rs", workdir / "job.json"
        original.write_text(job.source)
        job_file.write_text(json.dumps(job.to_dict()))
        environment = dict(os.environ)
        for reducer in (_treereduce, _cvise):
            candidate = reducer(workdir, original, job_file, environment).read_text()
            if verify(candidate, job, count(best)).accepted:
                best = candidate
    return Job.from_dict({**job.to_dict(), "baseline_tokens": count(best), "baseline_source": best})
