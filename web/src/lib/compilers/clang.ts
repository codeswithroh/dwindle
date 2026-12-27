import type { Compiler } from "./types";
import { cppLexer } from "./cppLexer";

const FRAME = /^ *#(\d+) +0x[0-9a-f]+ (.*?)(?: \(\/[^)]*\)| [\w./-]+:\d+(?::\d+)?)?$/;
const PLUMBING = /PrintStackTrace|SignalHandler|CleanupOnSignal|CrashRecovery|report_fatal_error|report_bad_alloc|llvm_unreachable|\(anonymous namespace\)/;
const ERROR = /(?:^|: )(?:fatal )?error: /;
const DRIVER_ERROR = "clang frontend command failed";
const NEAREST: Record<string, string> = { "23.1.7": "23.1.8" };

function plain(symbol: string): string {
  let depth = 0;
  let kept = "";
  for (const character of symbol.replaceAll("operator()", "operator_call")) {
    if ("<(".includes(character)) depth += 1;
    if (depth === 0) kept += character;
    if (">)".includes(character)) depth -= 1;
  }
  return kept.trim().split(" ").at(-1)!;
}

function ownFrames(lines: string[]): string[] {
  const frames = lines.map((line) => FRAME.exec(line)).filter((frame) => frame !== null);
  const last = frames.findLastIndex((frame) => frame[1] === "0");
  return frames.slice(Math.max(0, last))
    .map((frame) => frame[2]!)
    .filter((frame) => !PLUMBING.test(frame))
    .map(plain)
    .filter((symbol) => symbol.includes("::") && !symbol.startsWith("std::"));
}

export const clang: Compiler = {
  name: "clang",
  language: "c++",
  label: "C++",
  verb: "must crash in",
  root: "",
  file: "cpp",
  lexer: cppLexer,
  versions: ["clang 23.1.7", "clang 19.1.7", "clang 21.1.8", "clang 22.1.8"],
  defaultFlags: "-std=c++23",
  flagsIn: (text) => /-std=(?:c|gnu)\+\+\w+/.exec(text)?.[0] ?? null,
  explorerId: (toolchain) => {
    const version = toolchain.replace("clang ", "");
    return `clang${(NEAREST[version] ?? version).replaceAll(".", "")}`;
  },
  parse(output) {
    const lines = output.split("\n");
    const site = ownFrames(lines)[0];
    if (!site) return null;
    return { site, landmark: site, errors: lines.filter((line) => ERROR.test(line) && !line.includes(DRIVER_ERROR)).length };
  },
};
