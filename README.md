<p align="center">
  <img src="brand/wordmark.svg" width="420" alt="Dwindle">
</p>

<p align="center">
  A Bittensor subnet that pays for the smallest program that still crashes the compiler.
</p>

<p align="center">
  <a href="https://dwindle-subnet.vercel.app">Site</a> ·
  <a href="https://dwindle-subnet.vercel.app/bench">Shrink a crash in the browser</a> ·
  <a href="docs/incentives.md">Incentive design</a> ·
  <a href="docs/pitch.md">Pitch</a> ·
  <a href="https://youtu.be/cKu6OmHEoPY">Video</a>
</p>

<p align="center">
  <a href="https://youtu.be/cKu6OmHEoPY"><img src="docs/media/video.jpg" width="720" alt="Watch the 97 second demo: one Rust crash cut from 398 tokens to 115"></a>
</p>

## Contents

- [Why](#why)
- [How a round works](#how-a-round-works)
- [Mine](#mine)
- [Send a crash](#send-a-crash)
- [Validate](#validate)
- [Check us](#check-us)
- [What we measured](#what-we-measured)
- [Limits](#limits)
- [Layout](#layout)

## Why

A compiler crash usually arrives as a long program. Before anyone can fix it, someone has to cut it down to the few lines that matter. On 27 December 2026 the Rust project had [177 open issues](https://github.com/rust-lang/rust/issues?q=is%3Aissue%20state%3Aopen%20label%3AE-needs-mcve) waiting for a smaller example, and LLVM had [135](https://github.com/llvm/llvm-project/issues?q=is%3Aissue%20state%3Aopen%20label%3Aneeds-reduction).

Finding the smallest program is hard and has no known best method. Checking one takes seconds: run the compiler and see if it crashes in the same place. Work that is hard to do and cheap to check is what a subnet is good at.

## How a round works

```mermaid
sequenceDiagram
    participant M as Miner
    participant C as Bittensor chain
    participant V as Validator
    M->>M: Shrink a program, check it locally
    M->>C: Seal it with a timelock
    Note over C: Round closes, then the key to every entry appears on chain
    V->>C: Read what was sealed at the close, and open it
    V->>V: Run four compiler versions in a sandbox
    V->>C: Set weights, publish the ledger
```

An entry is paid only if it

1. has fewer tokens than the best known program,
2. crashes in the same place: the same line and query in rustc, or the same two compiler functions in Clang,
3. adds no compile errors the original did not have,
4. does what the original does on three other versions of the compiler, whether that is the same crash, another one or none.

The payment is `log2(before / after)`, the number of times the best known program was halved. The smallest entry wins, and the earliest wins a tie. Whatever a round does not earn is burned. The reasons are in [docs/incentives.md](docs/incentives.md).

## Mine

You need 64-bit x86 Linux, Python 3.11 or newer and a testnet wallet.

```sh
git clone https://github.com/codeswithroh/dwindle
cd dwindle/subnet
./setup.sh
.venv/bin/dwindle register --wallet <name>
.venv/bin/dwindle jobs
.venv/bin/dwindle show <job> > smaller.rs
```

Make `smaller.rs` smaller, with any tool you like, then send it:

```sh
.venv/bin/dwindle mine --wallet <name> <job> smaller.rs
```

The command runs the validator's own checks first and tells you if the entry would be refused, so nothing is spent on a losing entry. `setup.sh` installs four versions of rustc, four of Clang, and [bubblewrap](https://github.com/containers/bubblewrap), which keeps the programs away from your files and network.

### On autopilot

```sh
.venv/bin/dwindle hunt --wallet <name>
```

This goes through every open crash, tries cuts on each and seals up to four finds. The built-in shrinker is a simple one. To use your own, pass a command that rewrites the program file it is given:

```sh
.venv/bin/dwindle hunt --solver "python my_solver.py" --wallet <name>
```

### With an AI assistant

`dwindle agent` is an [MCP](https://modelcontextprotocol.io) server. It gives an assistant four tools: `list_jobs`, `read_job`, `check_program` and, if you pass a wallet, `submit_program`.

```json
{
  "mcpServers": {
    "dwindle": {
      "command": "/path/to/dwindle/subnet/.venv/bin/dwindle",
      "args": ["agent", "--wallet", "<name>"]
    }
  }
}
```

### In the browser

No wallet yet? The [bench](https://dwindle-subnet.vercel.app/bench) lets you cut a program in the browser and run it on the same compiler versions through [Compiler Explorer](https://godbolt.org).

## Send a crash

[Send a crash](https://dwindle-subnet.vercel.app/send) takes a link to a Rust or LLVM bug report, finds the program in it, and crashes it on four compiler versions. You can shrink it on the bench right away or hand it to the miners as a GitHub issue.

Whoever runs the queue turns a report into a job with one command. It checks that the crash repeats, then records what the free reducers achieve:

```sh
.venv/bin/dwindle add https://github.com/llvm/llvm-project/issues/226886
```

It needs [C-Vise](https://github.com/marxin/cvise) and, for Rust, [treereduce](https://github.com/langston-barrett/treereduce).

## Validate

```sh
.venv/bin/dwindle validate --wallet <name>
```

A validator reads what was sealed at the close of the round, waits for the key to appear on chain, opens the entries, runs the checks, and sets weights. [`subnet/data/subnet.json`](subnet/data/subnet.json) holds the subnet number, 798 on testnet, and the round timing. Our own validator writes each round to the [`ledger` branch](https://github.com/codeswithroh/dwindle/tree/ledger). To run one on GitHub's machines, copy [`ops/settle.yml`](ops/settle.yml) into `.github/workflows` and add the two hotkey secrets it names.

## Check us

The test chain gives this subnet one validator seat, and it is ours. So the validator has to be checkable by someone who does not trust it.

```sh
.venv/bin/dwindle audit 3
```

This reads the sealed entries of round 3 from the chain as they were when it closed, opens them with the drand key the chain stores, runs the compilers again and compares the pay it works out with the weights on chain. Any past round works, and no wallet is needed.

The [rounds page](https://dwindle-subnet.vercel.app/rounds) does the lighter half of this in your browser. It reads the weights straight from a Bittensor node and compares them with the published ledger.

## What we measured

### Open bug reports

Three issues that were open in the Rust repository on 27 December 2026, paid in round 3 on testnet. Sizes are in tokens, and every number follows the same rules as a miner's entry.

| Issue | As reported | Best free tool | Our miner |
| --- | --- | --- | --- |
| [#126696](https://github.com/rust-lang/rust/issues/126696) | 736 | 599 | **86** |
| [#135427](https://github.com/rust-lang/rust/issues/135427) | 398 | 337 | **115** |
| [#161404](https://github.com/rust-lang/rust/issues/161404) | 434 | 373 | **194** |

The first two carry the label that asks for a smaller example. People have tried. On #135427 a user posted a version of 187 tokens in September 2026, made by hand and with treereduce, but it adds 7 compile errors that the original does not have. For #126696 the Rust test folder has a version of 111 tokens, and on rustc 1.101.0 it now crashes in a different place.

Nine issues that were open in the LLVM repository on the same day, sent in rounds 4 and 5. Five of them got shorter in round 51, found by `dwindle hunt`, the automatic miner. The free tool here is C-Vise, run with our own checker as its test.

| Issue | As reported | C-Vise | Our miner |
| --- | --- | --- | --- |
| [#173727](https://github.com/llvm/llvm-project/issues/173727) | 338 | 25 | **23** |
| [#208972](https://github.com/llvm/llvm-project/issues/208972) | 178 | 134 | **126** |
| [#117958](https://github.com/llvm/llvm-project/issues/117958) | 150 | 64 | **43** |
| [#209095](https://github.com/llvm/llvm-project/issues/209095) | 111 | 94 | **54** |
| [#255934](https://github.com/llvm/llvm-project/issues/255934) | 106 | 63 | **43** |
| [#123471](https://github.com/llvm/llvm-project/issues/123471) | 105 | 80 | **39** |
| [#141603](https://github.com/llvm/llvm-project/issues/141603) | 96 | 60 | **47** |
| [#174951](https://github.com/llvm/llvm-project/issues/174951) | 93 | 39 | **23** |
| [#226886](https://github.com/llvm/llvm-project/issues/226886) | 93 | 46 | **34** |

We searched 1,552 open LLVM crash reports, found a program in 324, and 44 of those still crash Clang 23.1.7. We started with twelve and dropped three: one does not crash the same way every time, and two do not crash the same way in Compiler Explorer's builds of Clang.

### Twenty crashes from the Rust test folder

We took the 20 largest crashes that still reproduce from the `tests/crashes` folder of rustc 1.101.0. We shrank each one with treereduce and C-Vise in two ways: alone and one after the other, and then again with our own checker as their test, so they had to follow the same rules as a miner. We kept the best result. Then a miner built on a language model, with C-Vise to finish, worked on the same 20.

The miner had the smaller program on **14 of 20**. The free tools were as good or better on the other 6. Run without our checker, C-Vise drifted on 4 of 20 to a program that behaves like a different bug on other compiler versions.

What this does not show: the twenty are curated files, twelve open reports is a small number, and it was one miner. No maintainer has reviewed these programs yet.

## Limits

- Rust and Clang crashes for now. Another compiler is [one more module](subnet/dwindle/compilers) that says how to run it and how to read its crash.
- C++ programs may not use the preprocessor, so a report has to be preprocessed first.
- A few crashes depend on memory layout and do not repeat every time. Those are refused as jobs.
- An entry has to fit in 900 bytes on chain after compression.
- The subnet runs on testnet. The programs on it are public bug reports.
- Each crash pays less as it gets smaller. The subnet needs a steady flow of new ones.

## Layout

| Path | What is there |
| --- | --- |
| `subnet/dwindle` | Checker, scoring, miner, validator, chain adapter |
| `subnet/tests` | Tests, including programs that try to cheat |
| `subnet/data` | Open jobs and subnet settings |
| `web` | The site, in React and TypeScript |
| `brand` | Logo source and files |
| `docs` | Incentive design and pitch |

Run the tests with `pytest` in `subnet` and `npm test` in `web`.

## License

[MIT](LICENSE)
