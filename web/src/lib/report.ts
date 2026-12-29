import { compilerFor, compilers, type Compiler } from "./compilers";
import { compile, explorerUrl, landmark, NO_CRASH, observe, versionName } from "./godbolt";
import type { Job } from "./jobs";
import { tokenize } from "./lexer";
import { REPOSITORY } from "./site";

const ISSUE_LINK = /github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)|^([\w.-]+\/[\w.-]+)#(\d+)$/;
const FENCE = /^[ \t]*(`{3,})[ \t]*([\w+]*)[^\n]*\n([\s\S]*?)^[ \t]*\1/gm;
const LANGUAGES: Record<string, string> = { rust: "rust", rs: "rust", "c++": "c++", cpp: "c++", cc: "c++", cxx: "c++", c: "c++" };
const FLAGS = /^\/\/@ ?compile-flags: ?(.*)$/m;
const LANGUAGE_OF_REPOSITORY: Record<string, string> = { "rust-lang/rust": "rust", "llvm/llvm-project": "c++" };
const NOT_CODE = /^(?:Program received signal|Stack dump|thread '|error|#\d+ |\$ )/m;
const MOST_PROGRAMS = 5;

export interface Draft {
  compiler: Compiler;
  source: string;
  flags: string;
  origin: string;
}

export function issueReference(text: string): { repository: string; number: string } | null {
  const found = ISSUE_LINK.exec(text.trim());
  if (!found) return null;
  return { repository: (found[1] ?? found[3])!, number: (found[2] ?? found[4])! };
}

function compilerOf(language: string | undefined): Compiler | undefined {
  return compilers.find((compiler) => compiler.language === language);
}

function looksLikeCode({ source }: { source: string }): boolean {
  return /[;{}]/.test(source) && !NOT_CODE.test(source);
}

function flagsOf(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

export function programsIn(body: string, repository: string): Draft[] {
  const assumed = LANGUAGE_OF_REPOSITORY[repository];
  const blocks = [...body.replaceAll("\r", "").matchAll(FENCE)].map(([, , tag, source]) => ({ language: LANGUAGES[tag!.toLowerCase()], tag: tag!, source: source! }));
  const tagged = blocks.filter(({ language }) => language !== undefined);
  const guessed = blocks.filter((block) => assumed !== undefined && block.tag === "" && looksLikeCode(block));
  return [...tagged, ...guessed].slice(0, MOST_PROGRAMS).flatMap(({ language, source }) => {
    const compiler = compilerOf(language ?? assumed);
    if (!compiler) return [];
    return [{ compiler, source, flags: FLAGS.exec(source)?.[1]?.trim() || (compiler.flagsIn(body) ?? compiler.defaultFlags), origin: "" }];
  });
}

async function firstCrashing(drafts: Draft[], signal?: AbortSignal): Promise<Draft> {
  if (drafts.length === 1) return drafts[0]!;
  const crashes = await Promise.all(drafts.map(({ compiler, source, flags }) => compile(compiler.versions[0]!, source, flagsOf(flags), signal)));
  return drafts[Math.max(0, crashes.findIndex((crash) => crash !== null))]!;
}

export async function readIssue(link: string, signal?: AbortSignal): Promise<Draft> {
  const issue = issueReference(link);
  if (!issue) throw new Error("That is not a GitHub issue link");
  const response = await fetch(`https://api.github.com/repos/${issue.repository}/issues/${issue.number}`, { signal });
  if (response.status === 403 || response.status === 429) throw new Error("GitHub limits how often this can be read. Try again later or paste the program");
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for that issue`);
  const { body } = (await response.json()) as { body: string | null };
  const drafts = programsIn(body ?? "", issue.repository);
  if (drafts.length === 0) throw new Error("No Rust or C++ program found in that report. Paste it below");
  const origins: Record<string, string> = { "rust-lang/rust": issue.number, "llvm/llvm-project": `llvm-${issue.number}` };
  return { ...(await firstCrashing(drafts, signal)), origin: origins[issue.repository] ?? "" };
}

async function ownId(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return `own-${[...new Uint8Array(digest)].slice(0, 8).map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export async function toJob({ compiler, source, flags, origin }: Draft, signal?: AbortSignal): Promise<Job | null> {
  const toolchains = compiler.versions;
  const program = { toolchains, flags: flagsOf(flags) };
  const tokens = tokenize(source, program).length;
  const observations = await observe(program, source, signal);
  const [primary] = observations;
  if (!primary) return null;
  const id = await ownId([source, ...program.flags, ...toolchains].join("\0"));
  return {
    ...program,
    id,
    source,
    crash: { site: primary.site, queries: [], errors: primary.errors },
    pattern: observations.map(landmark),
    start_tokens: tokens,
    baseline_tokens: tokens,
    baseline_source: source,
    origin: origin || `your crash ${id.slice(4, 8)}`,
  };
}

export function bugReport(job: Job, source: string, tokens: number): string {
  const compiler = compilerFor(job.toolchains);
  const versions = job.toolchains.map((version, index) => `${versionName(version)}: ${job.pattern[index] === NO_CRASH ? "no crash" : "crashes"}`).join(", ");
  return [
    `A smaller program for this crash, ${job.start_tokens} tokens down to ${tokens}:`,
    `\`\`\`${compiler.file}\n${source.trimEnd()}\n\`\`\``,
    `It crashes in the same place, \`${compiler.root}${job.crash.site}\`, and behaves like the original on every version I ran (${versions}). Flags: \`${job.flags.join(" ")}\`.`,
    `[Run it on Compiler Explorer](${explorerUrl(job, source)})`,
    "_Before posting: say in your own words how you made this, and whether an AI tool wrote any of it._",
  ].join("\n\n");
}

export function sendUrl(job: Job, { compiler }: Pick<Draft, "compiler">): string {
  const header = `//@ compile-flags: ${job.flags.join(" ")}\n`;
  const body = [
    `Crashes ${compiler.name} in \`${compiler.root}${job.crash.site}\`, ${job.start_tokens} tokens.`,
    `\`\`\`${compiler.file}\n${header}${job.source.trimEnd()}\n\`\`\``,
  ].join("\n\n");
  return `${REPOSITORY}/issues/new?${new URLSearchParams({ title: `Crash to shrink: ${job.origin}`, body })}`;
}
