import { compilerFor } from "./compilers";
import type { Job } from "./jobs";
import { scan } from "./lexing";

export { LexError } from "./lexing";

export function tokenize(source: string, { toolchains }: Pick<Job, "toolchains">): string[] {
  return scan(source, compilerFor(toolchains).lexer);
}
