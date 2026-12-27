import { clang } from "./clang";
import { rustc } from "./rustc";
import type { Compiler } from "./types";

export type { Compiler, Crash } from "./types";

export const compilers: Compiler[] = [rustc, clang];

export function compilerFor(toolchains: string[]): Compiler {
  return toolchains[0]?.startsWith("clang ") ? clang : rustc;
}
