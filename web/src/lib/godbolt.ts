import { compilerFor, type Crash } from "./compilers";
import type { Job } from "./jobs";

const API = "https://godbolt.org/api/compiler";
const ANSI = /\u001b\[[0-9;]*[mK]/g;
export const NO_CRASH = "-";

type Program = Pick<Job, "toolchains" | "flags">;

export interface CheckResult {
  verdict: "same" | "quiet" | "elsewhere" | "errors" | "drift";
  explanation: string;
  observations: (Crash | null)[];
}

export async function compile(version: string, source: string, flags: string[], signal?: AbortSignal): Promise<Crash | null> {
  const compiler = compilerFor([version]);
  const response = await fetch(`${API}/${compiler.explorerId(version)}/compile`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ source, options: { userArguments: flags.join(" ") } }),
    signal,
  });
  if (!response.ok) throw new Error(`Compiler Explorer answered ${response.status}`);
  const body = (await response.json()) as { stderr: { text: string }[] };
  return compiler.parse(body.stderr.map((line) => line.text.replace(ANSI, "")).join("\n"));
}

export function landmark(crash: Crash | null | undefined): string {
  return crash?.landmark ?? NO_CRASH;
}

export function versionName(toolchain: string): string {
  return toolchain.startsWith("clang ") ? toolchain : `rustc ${toolchain}`;
}

function judge(job: Job, observations: (Crash | null)[]): Omit<CheckResult, "observations"> {
  const [primary, ...others] = observations;
  if (!primary) return { verdict: "quiet", explanation: "The compiler no longer crashes." };
  if (primary.site !== job.crash.site) {
    return { verdict: "elsewhere", explanation: `It crashes, but in ${primary.site}. That is a different place.` };
  }
  if (primary.errors > job.crash.errors) {
    return { verdict: "errors", explanation: "Same crash, but the program now has compile errors the original did not have." };
  }
  const drifted = others.find((seen, index) => landmark(seen) !== job.pattern[index + 1]);
  const at = drifted === undefined ? -1 : others.indexOf(drifted);
  if (at >= 0) {
    return { verdict: "drift", explanation: `On ${versionName(job.toolchains[at + 1]!)} it behaves differently from the original, so it is probably another bug.` };
  }
  return { verdict: "same", explanation: "Same crash, on every compiler version." };
}

export function observe({ toolchains, flags }: Program, source: string, signal?: AbortSignal): Promise<(Crash | null)[]> {
  return Promise.all(toolchains.map((version) => compile(version, source, flags, signal)));
}

export async function check(job: Job, source: string, signal?: AbortSignal): Promise<CheckResult> {
  const observations = await observe(job, source, signal);
  return { ...judge(job, observations), observations };
}

export function explorerUrl(job: Program, source: string): string {
  const compiler = compilerFor(job.toolchains);
  const state = {
    sessions: [{
      id: 1,
      language: compiler.language,
      source,
      compilers: [{ id: compiler.explorerId(job.toolchains[0]!), options: job.flags.join(" ") }],
    }],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  return `https://godbolt.org/clientstate/${encodeURIComponent(btoa(String.fromCharCode(...bytes)))}`;
}
