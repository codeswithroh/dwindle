from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import json
import re

from .baseline import NotReproducible, describe, with_baseline
from .lexer import tokenize
from .models import Job

EDITION = re.compile(r"^//@ ?edition: ?(\d+)", re.M)
FLAGS = re.compile(r"^//@ ?compile-flags: ?(.*)$", re.M)
DEFAULT_EDITION = "2021"


def compiler_flags(text):
    edition = EDITION.search(text)
    extra = [flag for line in FLAGS.findall(text) for flag in line.split()]
    library = [] if any("crate-type" in flag for flag in extra) else ["--crate-type", "lib"]
    return ("--edition", edition.group(1) if edition else DEFAULT_EDITION, *extra, *library)


def without_comments(text):
    lines = [line for line in text.splitlines() if tokenize(line) and not line.lstrip().startswith("//")]
    return "\n".join(lines) + "\n"


def build(path, toolchains, cache):
    saved = cache / f"{path.stem}.json"
    if saved.exists():
        return Job.from_dict(json.loads(saved.read_text()))
    text = path.read_text()
    try:
        job = describe(without_comments(text), compiler_flags(text), toolchains, path.stem)
    except NotReproducible:
        return None
    job = with_baseline(job)
    saved.write_text(json.dumps(job.to_dict()))
    print(f"{job.origin}: {job.start_tokens} -> {job.baseline_tokens}", flush=True)
    return job


def main():
    parser = argparse.ArgumentParser(description="Turn crashing Rust files into jobs with a free-tool baseline")
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("--toolchains", nargs="+", required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--cache", type=Path, default=Path("data/.build"))
    options = parser.parse_args()
    options.cache.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(options.workers) as pool:
        jobs = [job for job in pool.map(lambda path: build(path, options.toolchains, options.cache), options.files) if job]
    options.out.write_text(json.dumps([job.to_dict() for job in jobs], indent=1))

if __name__ == "__main__":
    main()
