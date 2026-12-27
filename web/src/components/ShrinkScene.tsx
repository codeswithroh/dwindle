import { ArrowUpRight } from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { align } from "../lib/align";
import { compilerFor } from "../lib/compilers";
import { explorerUrl, versionName } from "../lib/godbolt";
import { issueUrl, type Job } from "../lib/jobs";
import { render } from "../lib/layout";
import type { Best } from "../lib/ledger";
import { tokenize } from "../lib/lexer";
import { useScrollProgress } from "../lib/motion";
import { fontWeight } from "../lib/pay";
import { TokenField } from "./TokenField";

const STAGE_LABELS = ["The bug report", "The best free tool", "A Dwindle miner"];

function stageAt(progress: number): number {
  return progress < 0.3 ? 0 : progress < 0.62 ? 1 : 2;
}

export function ShrinkScene({ job, best }: { job: Job; best: Best }) {
  const root = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);
  const compiler = compilerFor(job.toolchains);
  const versions = useMemo(() => [job.source, job.baseline_source, best.source].map((source) => tokenize(source, job)), [job, best]);
  const strands = useMemo(() => align(versions), [versions]);
  useScrollProgress(root, (progress) => setStage(stageAt(progress)), "top top", "bottom bottom");
  const size = versions[stage]!.length;
  const jump = (target: number) => {
    const box = root.current!;
    const room = box.offsetHeight - innerHeight;
    scrollTo({ top: box.offsetTop + room * [0.1, 0.46, 0.85][target]!, behavior: "smooth" });
  };

  return (
    <section ref={root} className="shrink" aria-label="One crash, shrunk twice">
      <div className="shrink-stage">
        <div className="shrink-side">
          <output className="shrink-count" style={{ fontWeight: fontWeight(size, versions[0]!.length) }}>{size}</output>
          <p className="shrink-unit">tokens</p>
          <ol className="shrink-steps">
            {STAGE_LABELS.map((label, index) => (
              <li key={label}>
                <button type="button" className={index === stage ? "is-here" : ""} onClick={() => jump(index)}>
                  <span className="meter"><span style={{ transform: `scaleX(${versions[index]!.length / versions[0]!.length})` }} /></span>
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="shrink-code">
          <TokenField strands={strands} stage={stage} weight={420} />
          <div className="crash-line">
            <span>{versionName(job.toolchains[0]!)} {compiler.verb}</span>
            <strong>{compiler.root}{job.crash.site}</strong>
          </div>
          <div className="shrink-actions">
            <a className="button quiet" href={explorerUrl(job, render(versions[stage]!))} target="_blank" rel="noreferrer">
              Crash it in Compiler Explorer <ArrowUpRight size={16} weight="bold" />
            </a>
            <Link className="text-link" href={`/bench/${job.id}`}>Shrink it further</Link>
            {issueUrl(job) && <a className="text-link" href={issueUrl(job)!} target="_blank" rel="noreferrer">Read the bug report</a>}
          </div>
        </div>
      </div>
    </section>
  );
}
