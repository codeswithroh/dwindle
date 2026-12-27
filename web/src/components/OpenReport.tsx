import { useRef, type ReactNode } from "react";
import { Link } from "wouter";
import { issueUrl, type Job } from "../lib/jobs";
import type { Best } from "../lib/ledger";
import { useSeen } from "../lib/motion";
import { fontWeight } from "../lib/pay";

interface Attempt {
  when: string;
  tokens: number;
  newErrors: number;
  what: string;
  link: ReactNode;
}

const POSTED_ATTEMPT = { when: "September 2026", tokens: 187, newErrors: 7, what: "A Rust user cuts it by hand, runs a free tool on it and posts the result." };

function errorsLine(count: number): string {
  return count === 0 ? "No new compile errors" : `${count} new compile errors`;
}

export function OpenReport({ job, best }: { job: Job; best: Best }) {
  const ref = useRef<HTMLOListElement>(null);
  const seen = useSeen(ref);
  const issue = issueUrl(job)!;
  const onIssue = (label: string) => <a className="text-link" href={issue} target="_blank" rel="noreferrer">{label}</a>;
  const attempts: Attempt[] = [
    { when: "January 2025", tokens: job.start_tokens, newErrors: 0, what: "The crash is reported. The Rust team asks for a smaller example.", link: onIssue("Read the report") },
    { ...POSTED_ATTEMPT, link: onIssue("Read the comment") },
    { when: "December 2026", tokens: best.tokens, newErrors: 0, what: "Our miner's program passes every check on four compiler versions.", link: <Link className="text-link" href={`/bench/${job.id}`}>Try to beat it</Link> },
  ];
  return (
    <ol ref={ref} className="attempts">
      {attempts.map(({ when, tokens, newErrors, what, link }, index) => (
        <li key={when} className={index === attempts.length - 1 ? "attempt is-ours" : "attempt"}>
          <p className="attempt-when">{when}</p>
          <p className="attempt-count" style={{ fontWeight: seen ? fontWeight(tokens, job.start_tokens) : 900 }}>{tokens}<span>tokens</span></p>
          <span className="meter"><span style={{ transform: `scaleX(${seen ? tokens / job.start_tokens : 1})` }} /></span>
          <p className="attempt-what">{what}</p>
          <p className={newErrors ? "attempt-errors is-bad" : "attempt-errors"}>{errorsLine(newErrors)}</p>
          {link}
        </li>
      ))}
    </ol>
  );
}
