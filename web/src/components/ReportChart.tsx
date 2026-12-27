import { useState } from "react";
import { Link } from "wouter";
import { jobName, type Job } from "../lib/jobs";
import { bestFor, type Ledger } from "../lib/ledger";

function Row({ job, ledger, isHere, onEnter }: { job: Job; ledger: Ledger; isHere: boolean; onEnter: () => void }) {
  const best = bestFor(job, ledger);
  const at = (tokens: number) => `${(tokens / job.start_tokens) * 100}%`;
  return (
    <li>
      <Link href={`/bench/${job.id}`} className={`report-row ${isHere ? "is-here" : ""}`} onPointerEnter={onEnter} onFocus={onEnter} aria-label={`${jobName(job)}: ${job.start_tokens} tokens reported, ${job.baseline_tokens} with the free tool, ${best.tokens} from our miner`}>
        <span className="report-name">{jobName(job)}</span>
        <span className="report-track">
          <i className="report-ours" style={{ width: at(best.tokens) }} />
          <i className="report-free" style={{ left: at(job.baseline_tokens) }} />
        </span>
        <span className="report-numbers"><s>{job.start_tokens}</s><span>{job.baseline_tokens}</span><b>{best.tokens}</b></span>
      </Link>
    </li>
  );
}

export function ReportChart({ jobs, ledger }: { jobs: Job[]; ledger: Ledger }) {
  const [here, setHere] = useState<string | null>(null);
  return (
    <div className="report-chart">
      <p className="report-key"><span className="key-start">reported</span><span className="key-free">best free tool</span><span className="key-ours">our miner</span></p>
      <ol onPointerLeave={() => setHere(null)}>
        {jobs.map((job) => <Row key={job.id} job={job} ledger={ledger} isHere={job.id === here} onEnter={() => setHere(job.id)} />)}
      </ol>
    </div>
  );
}
