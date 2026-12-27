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

export const jobs = raw as Job[];

export function jobById(id: string): Job | undefined {
  return jobs.find((job) => job.id === id);
}

export function jobByOrigin(origin: string): Job | undefined {
  return jobs.find((job) => job.origin === origin);
}

export function issueUrl(job: Job): string | null {
  const issue = /^(\d{4,})/.exec(job.origin);
  return issue ? `https://github.com/rust-lang/rust/issues/${issue[1]}` : null;
}

export function jobName(job: Job): string {
  const issue = /^(\d{4,})(-\d+)?/.exec(job.origin);
  return issue ? `#${issue[1]}${issue[2] ?? ""}` : job.origin.replaceAll("-", " ");
}

export function runsInBrowser(job: Job): boolean {
  return !job.flags.some((flag) => flag.startsWith("-Z") || flag.startsWith("-C"));
}
