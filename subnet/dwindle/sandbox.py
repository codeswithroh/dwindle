from pathlib import Path
import shutil
import subprocess
import tempfile

from .compilers import compiler

FILE_BYTES = 64 * 1024**2
TIMEOUT_SECONDS = 20
SYSTEM_DIRS = ("/lib", "/lib64", "/usr/lib")
CRASH_CODES = 101


class Unavailable(RuntimeError):
    pass


def _toolchain(tool, version):
    path = tool.root(version)
    if not path.is_dir():
        raise Unavailable(f"{tool.NAME} {version} is missing; run: {tool.install_hint(version)}")
    return path


def _command(tool, version, workdir, flags):
    if not shutil.which("bwrap"):
        raise Unavailable("bubblewrap is missing; run: apt install bubblewrap")
    mounts = [arg for d in SYSTEM_DIRS if Path(d).exists() for arg in ("--ro-bind", d, d)]
    environment = [arg for pair in tool.ENVIRONMENT.items() for arg in ("--setenv", *pair)]
    source = f"/job/{tool.FILE}"
    program, *arguments = tool.arguments(flags, source)
    return [
        "bwrap", "--unshare-all", "--die-with-parent", "--new-session", "--clearenv",
        "--ro-bind", str(_toolchain(tool, version)), "/toolchain", *mounts,
        "--proc", "/proc", "--dev", "/dev",
        "--size", str(FILE_BYTES), "--tmpfs", "/tmp",
        "--ro-bind", str(workdir / tool.FILE), source, "--chdir", "/tmp", *environment,
        f"/toolchain/{program}", *arguments,
    ]


def observe(source, version, flags):
    tool = compiler(version)
    with tempfile.TemporaryDirectory(prefix="dwindle-") as directory:
        workdir = Path(directory)
        (workdir / tool.FILE).write_text(source)
        limits = ["prlimit", f"--as={tool.MEMORY_BYTES}", f"--fsize={FILE_BYTES}", f"--cpu={TIMEOUT_SECONDS}", "--"]
        try:
            done = subprocess.run(
                limits + _command(tool, version, workdir, flags),
                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=TIMEOUT_SECONDS,
            )
        except subprocess.TimeoutExpired:
            return None
        crashed = done.returncode < 0 or done.returncode >= CRASH_CODES
        return tool.parse(done.stderr[tool.OUTPUT].decode("utf-8", "replace"), crashed)
