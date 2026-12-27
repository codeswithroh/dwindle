import { Broadcast, CaretLeft, CaretRight, CheckCircle, Prohibit } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ChainCheck } from "../components/ChainCheck";
import { ShareRing } from "../components/ShareRing";
import { Skeleton } from "../components/Skeleton";
import { TokenField } from "../components/TokenField";
import { align } from "../lib/align";
import { jobById, jobName, jobs } from "../lib/jobs";
import { minerName, useLedger, type Award, type Ledger, type Round } from "../lib/ledger";
import { tokenize } from "../lib/lexer";

function Timeline({ rounds, current, onPick }: { rounds: Round[]; current: number; onPick: (index: number) => void }) {
  const most = Math.max(0.5, ...rounds.map((round) => round.awards.reduce((sum, award) => sum + award.halvings, 0)));
  return (
    <div className="timeline" role="tablist" aria-label="Rounds">
      {rounds.map((round, index) => {
        const earned = round.awards.reduce((sum, award) => sum + award.halvings, 0);
        return (
          <button key={round.index} type="button" role="tab" aria-selected={index === current} onClick={() => onPick(index)} title={`Round ${round.index}: ${earned.toFixed(2)} halvings, ${round.refused.length + round.results.filter((result) => result.reason !== "accepted").length} refused`}>
            <i style={{ height: `${8 + (earned / most) * 88}%` }} />
          </button>
        );
      })}
    </div>
  );
}

function previousSource(rounds: Round[], position: number, award: Award): string {
  for (let i = position - 1; i >= 0; i -= 1) {
    const earlier = rounds[i]!.awards.find((entry) => entry.job_id === award.job_id);
    if (earlier) return earlier.source;
  }
  return jobById(award.job_id)?.baseline_source ?? award.source;
}

function Replay({ award, before, ledger }: { award: Award; before: string; ledger: Ledger }) {
  const [stage, setStage] = useState(0);
  const job = jobById(award.job_id);
  const strands = useMemo(() => align([before, award.source].map((source) => tokenize(source, job ?? { toolchains: [] }))), [before, award, job]);
  useEffect(() => {
    setStage(0);
    const timer = setTimeout(() => setStage(1), 900);
    return () => clearTimeout(timer);
  }, [award]);
  return (
    <article className="replay" onPointerEnter={() => setStage(0)} onPointerLeave={() => setStage(1)}>
      <header>
        <Link href={`/bench/${award.job_id}`}>{job ? jobName(job) : award.job_id}</Link>
        <span className="replay-count"><s>{award.before}</s><b>{award.after}</b></span>
      </header>
      <TokenField strands={strands} stage={stage} columns={42} weight={400} />
      <footer>{minerName(award.miner, ledger)}<b>{award.halvings.toFixed(2)} halvings</b></footer>
    </article>
  );
}

function Refusals({ round, ledger }: { round: Round; ledger: Ledger }) {
  const all = [...round.refused, ...round.results.filter((result) => result.reason !== "accepted")];
  if (all.length === 0) return null;
  return (
    <ul className="refusals" aria-label="Refused entries">
      {all.map((entry, index) => (
        <li key={index}><Prohibit size={20} weight="bold" /><b>{minerName(entry.miner, ledger)}</b>{entry.reason}</li>
      ))}
    </ul>
  );
}

export function Rounds() {
  const { ledger, live, loading } = useLedger();
  const [picked, setPicked] = useState<number | null>(null);
  if (loading) return <Skeleton />;
  const rounds = ledger.rounds;
  const current = Math.min(picked ?? rounds.length - 1, rounds.length - 1);
  const round = rounds[current];
  if (!round) {
    return (
      <main className="app-page empty">
        <h1>No round has closed yet</h1>
        <p>{jobs.length} crashes are ready. Shrink one while you wait.</p>
        <Link href="/bench" className="button">Open the bench</Link>
      </main>
    );
  }
  return (
    <main className="app-page rounds">
      <header className="rounds-head">
        <div className="rounds-title">
          <button type="button" className="icon-button" onClick={() => setPicked(current - 1)} disabled={current === 0} title="Earlier round" aria-label="Earlier round"><CaretLeft size={22} weight="bold" /></button>
          <h1>{round.index}</h1>
          <button type="button" className="icon-button" onClick={() => setPicked(current + 1)} disabled={current === rounds.length - 1} title="Later round" aria-label="Later round"><CaretRight size={22} weight="bold" /></button>
        </div>
        <span className={`source-tag ${live ? "is-live" : ""}`} title={live ? "Read from the validator's published ledger" : "Could not reach the live ledger, so this is the copy shipped with the site"}>
          {live ? <Broadcast size={18} weight="fill" /> : <CheckCircle size={18} />}
          {live ? "Live ledger" : "Saved copy"}{ledger.netuid !== undefined && `, testnet ${ledger.netuid}`}
        </span>
      </header>
      <Timeline rounds={rounds} current={current} onPick={setPicked} />
      <div className="round-body" key={round.index}>
        <ShareRing awards={round.awards} ledger={ledger} />
        <div className="replays">
          {round.awards.length === 0 && <p className="quiet-round">Nobody beat a best known program, so the whole share was burned.</p>}
          {round.awards.map((award) => <Replay key={award.job_id} award={award} before={previousSource(rounds, current, award)} ledger={ledger} />)}
        </div>
      </div>
      <Refusals round={round} ledger={ledger} />
      <ChainCheck round={round} ledger={ledger} />
    </main>
  );
}
