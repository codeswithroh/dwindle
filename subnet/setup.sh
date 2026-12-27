#!/bin/sh
set -eu
cd "$(dirname "$0")"

TOOLCHAINS="1.101.0 1.88.0 1.93.0 1.98.0"
CLANGS="23.1.7 19.1.7 21.1.8 22.1.8"
TARGET="x86_64-unknown-linux-gnu"
HOME_DIR="${DWINDLE_HOME:-$HOME/.dwindle}"
MICROMAMBA="$HOME_DIR/micromamba"
MICROMAMBA_URL="https://github.com/mamba-org/micromamba-releases/releases/latest/download/micromamba-linux-64"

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

if [ ! -x "$MICROMAMBA" ]; then
  mkdir -p "$HOME_DIR"
  curl -sSfLo "$MICROMAMBA" "$MICROMAMBA_URL"
  chmod +x "$MICROMAMBA"
fi

for version in $CLANGS; do
  major="${version%%.*}"
  prefix="$HOME_DIR/clang/$version"
  if [ ! -x "$prefix/bin/clang-$major" ]; then
    "$MICROMAMBA" create -y -q -r "$HOME_DIR/packages" -p "$prefix" -c conda-forge --override-channels "clang-$major=$version=default*"
  fi
  ln -sfn "clang-$major" "$prefix/bin/clang"
done

python3 -m venv .venv
.venv/bin/pip install -q -e ".[agent]"
echo "Ready. Try: .venv/bin/dwindle jobs"
