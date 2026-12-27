#!/bin/sh
set -eu
cd "$(dirname "$0")"

TOOLCHAINS="1.101.0 1.88.0 1.93.0 1.98.0"

need() {
  command -v "$1" >/dev/null 2>&1
}

if ! need bwrap || ! need prlimit; then
  sudo apt-get install -y bubblewrap util-linux
fi

if ! need rustup; then
  curl -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain none
  . "$HOME/.cargo/env"
fi

for version in $TOOLCHAINS; do
  rustup toolchain install "$version" --profile minimal --no-self-update
done

python3 -m venv .venv
.venv/bin/pip install -q -e .
echo "Ready. Try: .venv/bin/dwindle jobs"
