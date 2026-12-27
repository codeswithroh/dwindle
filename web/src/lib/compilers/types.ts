import type { Lexer } from "../lexing";

export interface Crash {
  site: string;
  landmark: string;
  errors: number;
}

export interface Compiler {
  name: string;
  language: string;
  label: string;
  verb: string;
  root: string;
  file: string;
  lexer: Lexer;
  versions: string[];
  defaultFlags: string;
  flagsIn: (text: string) => string | null;
  explorerId: (toolchain: string) => string;
  parse: (output: string) => Crash | null;
}
