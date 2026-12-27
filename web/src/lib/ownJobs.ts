import type { Job } from "./jobs";

const KEY = "dwindle:own-jobs";

export function ownJobs(): Job[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Job[];
  } catch {
    return [];
  }
}

export function saveOwnJob(job: Job) {
  localStorage.setItem(KEY, JSON.stringify([job, ...ownJobs().filter(({ id }) => id !== job.id)]));
}

export function removeOwnJob(id: string) {
  localStorage.setItem(KEY, JSON.stringify(ownJobs().filter((job) => job.id !== id)));
}

export function isOwn(job: Job): boolean {
  return job.id.startsWith("own-");
}
