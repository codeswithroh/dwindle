import { ArrowCounterClockwise, ArrowUpRight, CheckCircle, CircleNotch, Lightning, PencilSimple, Plus, Scissors, XCircle } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { CopyButton } from "../components/CopyButton";
import { compilerFor, compilers } from "../lib/compilers";
import { check, explorerUrl, landmark, versionName, type CheckResult } from "../lib/godbolt";
import { issueUrl, jobById, jobName, jobs, runsInBrowser, type Job } from "../lib/jobs";
import { layout, render } from "../lib/layout";
import { bestFor, byMostSaved, minerName, useLedger, type Ledger } from "../lib/ledger";
import { bugReport } from "../lib/report";
import { isOwn, ownJobs, removeOwnJob } from "../lib/ownJobs";
import { LexError, tokenize } from "../lib/lexer";
import { fontWeight, halvings } from "../lib/pay";

const CROWDED_FROM = 0.6;

type Status = { kind: "idle" } | { kind: "running" } | { kind: "failed"; message: string } | { kind: "done"; result: CheckResult };

function JobPicker({ current, ledger }: { current: Job; ledger: Ledger }) {
  const [language, setLanguage] = useState<string | null>(null);
  const most = Math.max(...jobs.map((job) => job.start_tokens));
  const shown = [...ownJobs(), ...byMostSaved(ledger)].filter((job) => language === null || compilerFor(job.toolchains).language === language);
  return (
    <aside className="picker" aria-label="Crashes">
      <Link href="/send" className="picker-send" title="Check a crash of your own and shrink it here"><Plus size={18} weight="bold" /> Your crash</Link>
      <div className="segmented picker-filter" role="group" aria-label="Show">
        <button type="button" aria-pressed={language === null} onClick={() => setLanguage(null)} title="Every crash">All</button>
        {compilers.map((compiler) => (
          <button key={compiler.name} type="button" aria-pressed={language === compiler.language} onClick={() => setLanguage(compiler.language)} title={`Only ${compiler.name} crashes`}>{compiler.label}</button>
        ))}
      </div>
      {shown.map((job) => {
        const best = bestFor(job, ledger);
        return (
          <Link key={job.id} href={`/bench/${job.id}`} className={job.id === current.id ? "is-here" : ""} title={`${job.start_tokens} tokens reported, ${best.tokens} now`}>
            <span style={{ fontWeight: fontWeight(best.tokens, 160) }}>{jobName(job)}</span>
            <span className="picker-bar">
              <i style={{ width: `${(job.start_tokens / most) * 100}%` }} />
              <i style={{ width: `${(best.tokens / most) * 100}%` }} />
            </span>
          </Link>
        );
      })}
    </aside>
  );
}

function VersionDots({ job, status }: { job: Job; status: Status }) {
  return (
    <div className="versions">
      {job.toolchains.map((version, index) => {
        const seen = status.kind === "done" ? status.result.observations[index] : undefined;
        const matches = status.kind === "done" && landmark(seen) === job.pattern[index];
        const state = status.kind === "running" ? "is-running" : status.kind !== "done" ? "" : matches ? "is-good" : "is-bad";
        const expected = job.pattern[index] === "-" ? "no crash" : `a crash in ${job.pattern[index]}`;
        return (
          <span key={version} className={`version ${state}`} title={`${versionName(version)}: expects ${expected}${status.kind === "done" ? `, got ${seen ? `a crash in ${seen.landmark}` : "no crash"}` : ""}`}>
            <i />{version.replace("clang ", "")}
          </span>
        );
      })}
    </div>
  );
}

function CutBoard({ tokens, onCut }: { tokens: string[]; onCut: (from: number, to: number) => void }) {
  const placed = useMemo(() => layout(tokens, 60), [tokens]);
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const low = range ? Math.min(range.from, range.to) : -1;
  const high = range ? Math.max(range.from, range.to) : -1;
  useEffect(() => {
    if (!range) return;
    const finish = () => {
      onCut(low, high);
      setRange(null);
    };
    addEventListener("pointerup", finish, { once: true });
    return () => removeEventListener("pointerup", finish);
  }, [range, low, high, onCut]);
  const lines = (placed.at(-1)?.line ?? 0) + 1;
  return (
    <div className="cut-board" style={{ "--lines": lines } as React.CSSProperties} role="group" aria-label="Click a token to cut it, or drag across several">
      {placed.map((spot, index) => (
        <button
          key={index}
          type="button"
          className={`token ${index >= low && index <= high ? "is-marked" : ""}`}
          style={{ "--x": spot.column, "--y": spot.line } as React.CSSProperties}
          onPointerDown={(event) => { event.preventDefault(); setRange({ from: index, to: index }); }}
          onPointerEnter={() => range && setRange({ ...range, to: index })}
          onKeyDown={(event) => (event.key === "Enter" || event.key === "Delete") && onCut(index, index)}
        >
          {spot.text}
        </button>
      ))}
    </div>
  );
}

function VerdictLine({ job, status, source, size, best }: { job: Job; status: Status; source: string; size: number; best: number }) {
  if (status.kind === "idle") return <p className="verdict">Cut something, then crash it. Compiler Explorer runs the real compilers.</p>;
  if (status.kind === "running") return <p className="verdict"><CircleNotch className="spin" size={22} /> Running {job.toolchains.length} compilers</p>;
  if (status.kind === "failed") return <p className="verdict is-bad"><XCircle size={22} weight="fill" /> {status.message}</p>;
  const { verdict, explanation } = status.result;
  if (verdict !== "same") return <p className="verdict is-bad"><XCircle size={22} weight="fill" /> {explanation}</p>;
  const gain = halvings(best, size);
  return (
    <div className="verdict is-good">
      <CheckCircle size={22} weight="fill" /> {explanation} {gain > 0 ? <b>{best - size} smaller than {isOwn(job) ? "you sent it" : "the best known"}. {!isOwn(job) && `Worth ${gain.toFixed(2)} halvings.`}</b> : isOwn(job) ? "Nothing cut yet." : `The best known is ${best}.`}
      {size < job.start_tokens && <CopyButton text={bugReport(job, source, size)} label="Copy for the bug report" title="Copies a comment with the program, where it crashes and a link to run it" />}
    </div>
  );
}

function Workbench({ job, ledger }: { job: Job; ledger: Ledger }) {
  const best = bestFor(job, ledger);
  const storageKey = `dwindle:${job.id}`;
  const [history, setHistory] = useState<string[]>(() => [localStorage.getItem(storageKey) ?? render(tokenize(job.source, job))]);
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [, go] = useLocation();
  const running = useRef<AbortController | null>(null);
  const source = history.at(-1)!;
  const { tokens, problem } = useMemo(() => {
    try {
      return { tokens: tokenize(source, job), problem: null };
    } catch (error) {
      return { tokens: [], problem: error instanceof LexError ? error.message : String(error) };
    }
  }, [source, job]);
  const compiler = compilerFor(job.toolchains);
  const crowded = !best.miner && best.tokens / job.start_tokens > CROWDED_FROM;
  const inBrowser = runsInBrowser(job);

  useEffect(() => { localStorage.setItem(storageKey, source); }, [storageKey, source]);
  useEffect(() => () => running.current?.abort(), []);

  const update = (next: string) => {
    running.current?.abort();
    setStatus({ kind: "idle" });
    setHistory((past) => [...past.slice(-80), next]);
  };
  const cut = (from: number, to: number) => update(render(tokens.filter((_, index) => index < from || index > to)));
  const remove = () => {
    removeOwnJob(job.id);
    localStorage.removeItem(storageKey);
    go("/bench");
  };
  const undo = () => {
    setStatus({ kind: "idle" });
    setHistory((past) => (past.length > 1 ? past.slice(0, -1) : past));
  };
  const crash = async () => {
    const controller = new AbortController();
    running.current?.abort();
    running.current = controller;
    setStatus({ kind: "running" });
    try {
      setStatus({ kind: "done", result: await check(job, source, controller.signal) });
    } catch (error) {
      if (!controller.signal.aborted) setStatus({ kind: "failed", message: error instanceof Error ? error.message : "Compiler Explorer did not answer" });
    }
  };

  return (
    <section className="workbench">
      <header className="bench-head">
        <output className="bench-count" style={{ fontWeight: fontWeight(tokens.length, job.start_tokens) }}>{tokens.length}</output>
        <div className="bench-scale" role="img" aria-label={`Yours ${tokens.length}, best ${best.tokens}, free tools ${job.baseline_tokens}, reported ${job.start_tokens}`}>
          <span className="bench-fill" style={{ width: `${(tokens.length / job.start_tokens) * 100}%` }} />
          {best.tokens < job.start_tokens && <button type="button" style={{ left: `${(best.tokens / job.start_tokens) * 100}%` }} title={`Load the best known program (${best.miner ? minerName(best.miner, ledger) : "free tools"})`} onClick={() => update(render(tokenize(best.source, job)))}>best {best.tokens}</button>}
          {best.miner && <button type="button" className="low" style={{ left: `${(job.baseline_tokens / job.start_tokens) * 100}%` }} title="Load what the free tools found" onClick={() => update(render(tokenize(job.baseline_source, job)))}>free tools {job.baseline_tokens}</button>}
          <button type="button" className={crowded ? "end low" : "end"} style={{ left: "100%" }} title="Load the program as it was reported" onClick={() => update(render(tokenize(job.source, job)))}>reported {job.start_tokens}</button>
        </div>
      </header>
      <div className="bench-tools">
        <div className="segmented" role="group" aria-label="Edit mode">
          <button type="button" aria-pressed={!typing} onClick={() => setTyping(false)} title="Click or drag across tokens to remove them"><Scissors size={18} /> Cut</button>
          <button type="button" aria-pressed={typing} onClick={() => setTyping(true)} title="Rewrite the program by hand"><PencilSimple size={18} /> Write</button>
        </div>
        <button type="button" className="icon-button" onClick={undo} disabled={history.length < 2} title="Undo" aria-label="Undo"><ArrowCounterClockwise size={19} /></button>
        <VersionDots job={job} status={status} />
      </div>
      <div className="bench-code">
        {typing || problem
          ? <textarea value={source} onChange={(event) => update(event.target.value)} spellCheck={false} aria-label="Program" />
          : <CutBoard tokens={tokens} onCut={cut} />}
      </div>
      <div className="bench-foot">
        <div className="crash-line"><span>{compiler.verb}</span><strong>{compiler.root}{job.crash.site}</strong></div>
        <div className="bench-actions">
          {isOwn(job) && <button type="button" className="text-link" onClick={remove} title="Forget this crash. It is only kept in this browser">Remove</button>}
          {issueUrl(job) && <a className="text-link" href={issueUrl(job)!} target="_blank" rel="noreferrer">Bug report</a>}
          <a className="text-link" href={explorerUrl(job, source)} target="_blank" rel="noreferrer">Compiler Explorer <ArrowUpRight size={14} weight="bold" /></a>
          <button type="button" className="button" onClick={crash} disabled={!inBrowser || status.kind === "running" || problem !== null} title={inBrowser ? "Run this on every compiler version" : "This crash needs unstable compiler flags, so check it with the command line miner"}>
            <Lightning size={18} weight="fill" /> Crash it
          </button>
        </div>
      </div>
      <div aria-live="polite">{problem ? <p className="verdict is-bad"><XCircle size={22} weight="fill" /> {problem}</p> : <VerdictLine job={job} status={status} source={source} size={tokens.length} best={best.tokens} />}</div>
    </section>
  );
}

export function Bench({ id }: { id?: string }) {
  const { ledger } = useLedger();
  const job = (id && jobById(id)) || byMostSaved(ledger)[0];
  if (!job) return null;
  return (
    <main className="app-page bench">
      <JobPicker current={job} ledger={ledger} />
      <Workbench key={job.id} job={job} ledger={ledger} />
    </main>
  );
}
