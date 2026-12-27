import type { Job } from "./jobs";

const API = "https://godbolt.org/api/compiler";
const SITE = /^(?:thread '[^']*' (?:\(\d+\) )?panicked at |error: internal compiler error: )(?:\/\S+\/)?compiler\/(rustc_\w+\/src\/[^: \n]+):(\d+)/;
const ANSI = /\u001b\[[0-9;]*[mK]/g;
const IGNORED_ERRORS = ["internal compiler error", "aborting due", "the compiler unexpectedly panicked", "error[E0554]"];

export interface Observation {
  version: string;
  file: string;
  line: number;
  errors: number;
  message: string;
}

export interface CheckResult {
  verdict: "same" | "quiet" | "elsewhere" | "errors" | "drift";
  explanation: string;
  observations: (Observation | null)[];
}

function compilerId(version: string): string {
  return `r${version.replaceAll(".", "")}`;
}

function observe(version: string, output: string): Observation | null {
  const lines = output.split("\n");
  const at = lines.findIndex((line) => SITE.test(line));
  if (at < 0) return null;
  const site = SITE.exec(lines[at]!)!;
  const errors = lines.filter((line) => /^error(\[E\d+\])?:/.test(line) && !IGNORED_ERRORS.some((text) => line.includes(text)));
  return { version, file: site[1]!, line: Number(site[2]), errors: errors.length, message: lines[at]!.slice(0, 400) };
}

async function compile(version: string, source: string, flags: string[], signal?: AbortSignal): Promise<Observation | null> {
  const response = await fetch(`${API}/${compilerId(version)}/compile`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ source, options: { userArguments: flags.join(" ") } }),
    signal,
  });
  if (!response.ok) throw new Error(`Compiler Explorer answered ${response.status}`);
  const body = (await response.json()) as { stderr: { text: string }[] };
  return observe(version, body.stderr.map((line) => line.text.replace(ANSI, "")).join("\n"));
}

function judge(job: Job, observations: (Observation | null)[]): Omit<CheckResult, "observations"> {
  const [primary, ...others] = observations;
  if (!primary) return { verdict: "quiet", explanation: "The compiler no longer crashes." };
  if (`${primary.file}:${primary.line}` !== job.crash.site) {
    return { verdict: "elsewhere", explanation: `It crashes, but at ${primary.file}:${primary.line}. That is a different place.` };
  }
  if (primary.errors > job.crash.errors) {
    return { verdict: "errors", explanation: "Same crash, but the program now has compile errors the original did not have." };
  }
  const drifted = others.find((seen, index) => (seen?.file ?? "-") !== job.pattern[index + 1]);
  const at = drifted === undefined ? -1 : others.indexOf(drifted);
  if (at >= 0) {
    return { verdict: "drift", explanation: `On rustc ${job.toolchains[at + 1]} it behaves differently from the original, so it is probably another bug.` };
  }
  return { verdict: "same", explanation: "Same crash, on every compiler version." };
}

export async function check(job: Job, source: string, signal?: AbortSignal): Promise<CheckResult> {
  const observations = await Promise.all(job.toolchains.map((version) => compile(version, source, job.flags, signal)));
  return { ...judge(job, observations), observations };
}

export function explorerUrl(job: Job, source: string): string {
  const state = {
    sessions: [{
      id: 1,
      language: "rust",
      source,
      compilers: [{ id: compilerId(job.toolchains[0]!), options: job.flags.join(" ") }],
    }],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  return `https://godbolt.org/clientstate/${encodeURIComponent(btoa(String.fromCharCode(...bytes)))}`;
}
