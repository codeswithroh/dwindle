import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { align } from "./align";
import { decodeWeights, expectedWeights, publicKey, sameWeights } from "./chain";
import { clang } from "./compilers/clang";
import { rustc } from "./compilers/rustc";
import type { Ledger } from "./ledger";
import { programsIn } from "./report";
import { render } from "./layout";
import { tokenize } from "./lexer";

const DATA = "../subnet/tests/data";
const read = (extension: string) => readdirSync(DATA).filter((file) => file.endsWith(extension)).map((file) => readFileSync(`${DATA}/${file}`, "utf8"));
const sources = read(".rs");
const cppSources = read(".cpp");
const trickyRust = ["fn f<'a>(x: &'a u8, y: &'a u8) {}", 'r"\\" ; x', "/* /* n */ fn */ x", "/// doc\nx", "1.5e3 + 0..2", "let c = 'x'; '\\n'"];
const trickyCpp = ['R"x(a)")x" ; u8"b"_s', "x << 2 >> 1", "a<b<c>>::d", "1'000.5e-3 + .5f", "p->*q <=> r", "/* a */ int x; // b\nauto y = [](auto&&... z) {};"];
const programs = [
  ...[...sources, ...trickyRust].map((source) => ({ source, language: "rust", toolchains: rustc.versions })),
  ...[...cppSources, ...trickyCpp].map((source) => ({ source, language: "c++", toolchains: clang.versions })),
];

test.each(programs)("matches the validator's lexer", ({ source, language, toolchains }) => {
  const script = "import sys,json; from dwindle.lexer import tokenize; print(json.dumps(tokenize(sys.stdin.read(), sys.argv[1])))";
  const python = process.env.PYTHON ?? "python3";
  const expected = JSON.parse(execFileSync(python, ["-c", script, language], { input: source, cwd: "../subnet", encoding: "utf8" })) as string[];
  expect(tokenize(source, { toolchains })).toEqual(expected);
});

test.each(programs)("layout keeps every token", ({ source, toolchains }) => {
  const tokens = tokenize(source, { toolchains });
  expect(tokenize(render(tokens), { toolchains })).toEqual(tokens);
});

test("alignment replays each version", () => {
  const versions = [["a", "b", "c", "d"], ["a", "c"], ["a", "x", "c"]];
  const strands = align(versions);
  versions.forEach((version, stage) => {
    expect(strands.filter((s) => s.stages[stage] !== null).map((s) => s.text)).toEqual(version);
  });
});

test("the site and the validator use the same settings", () => {
  expect(JSON.parse(readFileSync("src/data/subnet.json", "utf8"))).toEqual(JSON.parse(readFileSync("../subnet/data/subnet.json", "utf8")));
});

test("weights are recomputed exactly as the chain stores them", () => {
  const ledger = JSON.parse(readFileSync("src/data/ledger.json", "utf8")) as Ledger;
  const round = ledger.rounds.find(({ index }) => index === 3)!;
  const seats = new Map([["5F9iyAz6aNnpBCaztzf2vkWqNFzmConWktzbqP6MMvpzPqdg", 1], ["5FpS5qU9tKN6NNMaTjzPxcPHv8Fhfrj6djnCfcUekfEz4fy5", 2]]);
  expect(sameWeights(expectedWeights(round.awards, (miner) => seats.get(miner)), decodeWeights("0x0c000001000100feb40200004b"))).toBe(true);
});

test("addresses decode to the public key on chain", () => {
  expect(publicKey("5CD2qisqrrNqyjhH6PacuyCcFxv2wKTaPvWWkMkNwqwWEmzm")).toBe("0659de378d90b0d745db98d7f8c1d56f7c2d33e39b30cb6106a0fcce6e61cc24");
});

test("a bug report gives up its program, its flags and nothing else", () => {
  const body = "Crash:\n```\nStack dump: { }\n```\n```c++\r\nint x;\r\n```\nRun with `clang++ -std=c++20 -c a.cpp`\n```\nstruct A {};\n```";
  const found = programsIn(body, "llvm/llvm-project");
  expect(found.map(({ source, flags, compiler }) => [source, flags, compiler.name])).toEqual([["int x;\n", "-std=c++20", "clang"], ["struct A {};\n", "-std=c++20", "clang"]]);
  expect(programsIn("no program here", "rust-lang/rust")).toEqual([]);
});

test("a clang stack dump is read from its last frame zero, past plumbing and local helpers", () => {
  const dump = [
    "<source>:1:1: error: something",
    "clang++: error: clang frontend command failed with exit code 139",
    " #0 0x01 llvm::sys::PrintStackTrace(llvm::raw_ostream&, int) (/opt/clang+0x1)",
    " #1 0x02 CrashRecoverySignalHandler(int) CrashRecoveryContext.cpp:0:0",
    " #2 0x03 (anonymous namespace)::Local::run() File.cpp:0:0",
    " #3 0x04 clang::Sema::ClassifyName(clang::Scope*, llvm::function_ref<void (int)>) (/opt/clang+0x2)",
  ].join("\n");
  expect(clang.parse(dump)).toEqual({ site: "clang::Sema::ClassifyName", landmark: "clang::Sema::ClassifyName", errors: 1 });
  expect(clang.parse("   0 |  __begin::__fn{}")).toBeNull();
});
