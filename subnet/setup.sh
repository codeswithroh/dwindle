#!/bin/sh
set -eu
cd "$(dirname "$0")"

TOOLCHAINS="1.101.0 1.88.0 1.93.0 1.98.0"
TARGET="x86_64-unknown-linux-gnu"

if [ "$(uname -sm)" != "Linux x86_64" ]; then
  echo "Dwindle runs its compilers on 64-bit x86 Linux." >&2
  exit 1
fi

need() {
  command -v "$1" >/dev/null 2>&1
}

if ! need bwrap || ! need prlimit; then
  sudo apt-get install -y bubblewrap util-linux
fi

if ! need rustup; then
  installer="$(mktemp -d)/rustup-init"
  curl -sSfo "$installer" "https://static.rust-lang.org/rustup/dist/$TARGET/rustup-init"
  chmod +x "$installer"
  "$installer" -y --profile minimal --default-toolchain none
  . "$HOME/.cargo/env"
fi

for version in $TOOLCHAINS; do
  rustup toolchain install "$version" --profile minimal --no-self-update
done

python3 -m venv .venv
.venv/bin/pip install -q -e .
echo "Ready. Try: .venv/bin/dwindle jobs"
