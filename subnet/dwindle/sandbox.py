from pathlib import Path
import os
import shutil
import subprocess
import tempfile

RUSTUP_HOME = Path(os.environ.get("RUSTUP_HOME", Path.home() / ".rustup"))
TARGET = "x86_64-unknown-linux-gnu"
MEMORY_BYTES = 4 * 1024**3
FILE_BYTES = 64 * 1024**2
OUTPUT_CHARS = 200_000
TIMEOUT_SECONDS = 20
SYSTEM_DIRS = ("/lib", "/lib64", "/usr/lib")


class Unavailable(RuntimeError):
    pass


def toolchain_path(version):
    path = RUSTUP_HOME / "toolchains" / f"{version}-{TARGET}"
    if not path.is_dir():
        raise Unavailable(f"rustc {version} is missing; run: rustup toolchain install {version} --profile minimal")
    return path


def _command(version, workdir, flags):
    if not shutil.which("bwrap"):
        raise Unavailable("bubblewrap is missing; run: apt install bubblewrap")
    mounts = [arg for d in SYSTEM_DIRS if Path(d).exists() for arg in ("--ro-bind", d, d)]
    return [
        "bwrap", "--unshare-all", "--die-with-parent", "--new-session", "--clearenv",
        "--ro-bind", str(toolchain_path(version)), "/toolchain", *mounts,
        "--proc", "/proc", "--dev", "/dev",
        "--size", str(FILE_BYTES), "--tmpfs", "/tmp",
        "--ro-bind", str(workdir / "x.rs"), "/job/x.rs", "--chdir", "/tmp",
        "--setenv", "RUSTC_BOOTSTRAP", "1", "--setenv", "RUSTC_ICE", "0", "--setenv", "RUST_BACKTRACE", "0",
        "/toolchain/bin/rustc", *flags, "--error-format=json", "--crate-name", "x", "--out-dir", "/tmp", "/job/x.rs",
    ]


def compile_source(source, version, flags):
    with tempfile.TemporaryDirectory(prefix="dwindle-") as directory:
        workdir = Path(directory)
        (workdir / "x.rs").write_text(source)
        limits = ["prlimit", f"--as={MEMORY_BYTES}", f"--fsize={FILE_BYTES}", f"--cpu={TIMEOUT_SECONDS}", "--"]
        try:
            done = subprocess.run(
                limits + _command(version, workdir, flags),
                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=TIMEOUT_SECONDS,
            )
        except subprocess.TimeoutExpired:
            return None
        return done.stderr[:OUTPUT_CHARS].decode("utf-8", "replace")
