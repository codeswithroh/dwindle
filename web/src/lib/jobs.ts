import { ownJobs } from "./ownJobs";
import raw from "../data/jobs.json";

export interface Job {
  id: string;
  source: string;
  flags: string[];
  toolchains: string[];
  crash: { site: string; queries: string[]; errors: number };
  pattern: string[];
  start_tokens: number;
  baseline_tokens: number;
  baseline_source: string;
  origin: string;
}

const ISSUE = /^(llvm-)?(\d{4,})(-\d+)?/;

export const jobs = raw as Job[];

export function jobById(id: string): Job | undefined {
  return [...ownJobs(), ...jobs].find((job) => job.id === id);
}

export function jobByOrigin(origin: string): Job | undefined {
  return jobs.find((job) => job.origin === origin);
}

export function issueUrl(job: Job): string | null {
  const issue = ISSUE.exec(job.origin);
  return issue ? `https://github.com/${issue[1] ? "llvm/llvm-project" : "rust-lang/rust"}/issues/${issue[2]}` : null;
}

export function jobName(job: Job): string {
  const issue = ISSUE.exec(job.origin);
  return issue ? `${issue[1] ? "LLVM " : "#"}${issue[2]}${issue[3] ?? ""}` : job.origin.replaceAll("-", " ");
}

export function runsInBrowser(job: Job): boolean {
  return !job.flags.some((flag) => flag.startsWith("-Z") || flag.startsWith("-C"));
}
