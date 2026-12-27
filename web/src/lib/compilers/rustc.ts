import type { Compiler } from "./types";
import { rustLexer } from "./rustLexer";

const SITE = /^(?:thread '[^']*' (?:\(\d+\) )?panicked at |error: internal compiler error: )(?:\/\S+\/)?compiler\/(rustc_\w+\/src\/[^: \n]+):(\d+)/;
const IGNORED_ERRORS = ["internal compiler error", "aborting due", "the compiler unexpectedly panicked", "error[E0554]"];

export const rustc: Compiler = {
  name: "rustc",
  language: "rust",
  label: "Rust",
  verb: "must panic at",
  root: "compiler/",
  file: "rs",
  lexer: rustLexer,
  versions: ["1.101.0", "1.88.0", "1.93.0", "1.98.0"],
  defaultFlags: "--edition 2021 --crate-type lib",
  flagsIn: (text) => {
    const edition = /edition[ =:"]+(20\d\d)/.exec(text)?.[1];
    return edition ? `--edition ${edition} --crate-type lib` : null;
  },
  explorerId: (toolchain) => `r${toolchain.replaceAll(".", "")}`,
  parse(output) {
    const lines = output.split("\n");
    const site = lines.map((line) => SITE.exec(line)).find((found) => found !== null);
    if (!site) return null;
    const errors = lines.filter((line) => /^error(\[E\d+\])?:/.test(line) && !IGNORED_ERRORS.some((text) => line.includes(text)));
    return { site: `${site[1]}:${site[2]}`, landmark: site[1]!, errors: errors.length };
  },
};
