import { useRef, useState } from "react";
import { Link } from "wouter";
import { jobName, type Job } from "../lib/jobs";
import { bestFor, minerName, type Ledger } from "../lib/ledger";
import { useSeen } from "../lib/motion";
import { fontWeight } from "../lib/pay";
import { LeafTile } from "./LeafTile";

function JobRow({ job, ledger, most, index }: { job: Job; ledger: Ledger; most: number; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeen(ref);
  const [near, setNear] = useState(false);
  const best = bestFor(job, ledger);
  const shown = seen && !near ? best.tokens : job.start_tokens;
  return (
    <div ref={ref} className="job-row" onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}>
      <div className="job-meters" aria-hidden>
        <span className="meter wide"><span style={{ transform: `scaleX(${job.baseline_tokens / most})` }} /></span>
        <span className="meter wide rust"><span style={{ transform: `scaleX(${best.tokens / most})` }} /></span>
      </div>
      <Link href={`/bench/${job.id}`} className="job-name" style={{ fontWeight: fontWeight(shown, most, 860) }}>{jobName(job)}</Link>
      <p className="job-facts">
        <b>{job.start_tokens}</b> reported, <b>{job.baseline_tokens}</b> with free tools, <b className="rust-text">{best.tokens}</b> {best.miner ? `by ${minerName(best.miner, ledger)}` : "so far"}
      </p>
      <LeafTile job={job} best={best} index={index} />
    </div>
  );
}

export function JobRows({ jobs, ledger }: { jobs: Job[]; ledger: Ledger }) {
  const most = Math.max(...jobs.map((job) => job.start_tokens));
  return <div className="job-rows">{jobs.map((job, index) => <JobRow key={job.id} job={job} ledger={ledger} most={most} index={index} />)}</div>;
}
