import { ArrowRight, CircleNotch, GithubLogo, Lightning, PaperPlaneTilt, Scissors, XCircle } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { compilers } from "../lib/compilers";
import { versionName } from "../lib/godbolt";
import type { Job } from "../lib/jobs";
import { LexError, tokenize } from "../lib/lexer";
import { saveOwnJob } from "../lib/ownJobs";
import { fontWeight } from "../lib/pay";
import { readIssue, sendUrl, toJob, type Draft } from "../lib/report";

const EXAMPLES = ["rust-lang/rust#135427", "llvm/llvm-project#226886"];
const HEAVIEST_AT = 400;
const EMPTY: Draft = { compiler: compilers[0]!, source: "", flags: compilers[0]!.defaultFlags, origin: "" };

type Work = "idle" | "reading" | "crashing";
type Outcome = { kind: "none" } | { kind: "failed"; message: string } | { kind: "quiet" } | { kind: "crash"; job: Job };

function sizeOf({ source, compiler }: Draft): { tokens: number; problem: string | null } {
  try {
    return { tokens: tokenize(source, { toolchains: compiler.versions }).length, problem: null };
  } catch (error) {
    return { tokens: 0, problem: error instanceof LexError ? error.message : String(error) };
  }
}

function Fingerprint({ draft, work, outcome }: { draft: Draft; work: Work; outcome: Outcome }) {
  const pattern = outcome.kind === "crash" ? outcome.job.pattern : null;
  return (
    <ol className="fingerprint" aria-label="What each compiler version does">
      {draft.compiler.versions.map((version, index) => {
        const seen = pattern?.[index];
        const crashed = seen !== undefined && seen !== "-";
        const state = work === "crashing" ? "is-running" : crashed ? "is-hit" : pattern ? "is-miss" : "";
        return (
          <li key={version} className={state}>
            <i />
            <b>{versionName(version)}</b>
            <span>{work === "crashing" ? "running" : crashed ? seen : pattern ? "no crash" : "not run yet"}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Result({ outcome, draft, problem }: { outcome: Outcome; draft: Draft; problem: string | null }) {
  const [, go] = useLocation();
  const message = problem ?? (outcome.kind === "failed" ? outcome.message : null);
  if (message) return <p className="verdict is-bad"><XCircle size={22} weight="fill" /> {message}</p>;
  if (outcome.kind === "quiet") return <p className="verdict is-bad"><XCircle size={22} weight="fill" /> {versionName(draft.compiler.versions[0]!)} compiles this without crashing. It may already be fixed, or it needs other flags.</p>;
  if (outcome.kind !== "crash") return <p className="verdict">All four compilers run your program. The places where they crash become its fingerprint.</p>;
  const { job } = outcome;
  const shrink = () => {
    saveOwnJob(job);
    go(`/bench/${job.id}`);
  };
  return (
    <div className="send-next">
      <button type="button" className="button" onClick={shrink} title="Keeps this crash in your browser and opens it on the bench"><Scissors size={18} /> Shrink it myself</button>
      <a className="button quiet" href={sendUrl(job, draft)} target="_blank" rel="noreferrer" title="Opens a GitHub issue with everything filled in. Miners get it once it is added to a round."><PaperPlaneTilt size={18} /> Give it to the miners</a>
    </div>
  );
}

export function Send() {
  const [link, setLink] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [work, setWork] = useState<Work>("idle");
  const [outcome, setOutcome] = useState<Outcome>({ kind: "none" });
  const running = useRef<AbortController | null>(null);
  const { tokens, problem } = useMemo(() => sizeOf(draft), [draft]);
  useEffect(() => () => running.current?.abort(), []);

  const during = async (kind: Work, task: (signal: AbortSignal) => Promise<void>) => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setOutcome({ kind: "none" });
    setWork(kind);
    try {
      await task(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setOutcome({ kind: "failed", message: error instanceof Error ? error.message : "That did not work" });
    } finally {
      if (running.current === controller) setWork("idle");
    }
  };
  const edit = (change: Partial<Draft>) => {
    running.current?.abort();
    setOutcome({ kind: "none" });
    setDraft((before) => ({ ...before, ...change }));
  };
  const read = (reference: string) => during("reading", async (signal) => {
    setLink(reference);
    setDraft(await readIssue(reference, signal));
  });
  const crash = () => during("crashing", async (signal) => {
    const job = await toJob(draft, signal);
    if (!signal.aborted) setOutcome(job ? { kind: "crash", job } : { kind: "quiet" });
  });

  return (
    <main className="app-page send">
      <header className="send-head">
        <h1>Send a crash</h1>
        <form className="send-link" onSubmit={(event) => { event.preventDefault(); read(link); }}>
          <GithubLogo size={24} weight="fill" />
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="Link to a Rust or LLVM bug report" aria-label="Link to a bug report" />
          <button type="submit" className="icon-button" disabled={!link.trim() || work === "reading"} title="Read the program from this report" aria-label="Read the report">
            {work === "reading" ? <CircleNotch className="spin" size={22} /> : <ArrowRight size={22} weight="bold" />}
          </button>
        </form>
        <p className="send-examples">Try {EXAMPLES.map((example) => <button key={example} type="button" className="text-link" onClick={() => read(example)}>{example}</button>)}</p>
      </header>
      <div className="send-body">
        <section className="send-program" aria-label="Program">
          <div className="bench-tools">
            <div className="segmented" role="group" aria-label="Language">
              {compilers.map((compiler) => (
                <button key={compiler.name} type="button" aria-pressed={draft.compiler === compiler} onClick={() => edit({ compiler, flags: compiler.defaultFlags })} title={`Crash ${compiler.name}`}>{compiler.label}</button>
              ))}
            </div>
            <input className="send-flags" value={draft.flags} onChange={(event) => edit({ flags: event.target.value })} aria-label="Compiler flags" title="Compiler flags" spellCheck={false} />
          </div>
          <div className={`bench-code ${work === "reading" ? "is-reading" : ""}`}>
            <textarea value={draft.source} onChange={(event) => edit({ source: event.target.value })} placeholder="Or paste a program here" spellCheck={false} aria-label="Program" />
          </div>
        </section>
        <aside className="send-side">
          <output className="bench-count" style={{ fontWeight: fontWeight(tokens, HEAVIEST_AT) }} title="Tokens in this program">{tokens}</output>
          <button type="button" className="button" onClick={crash} disabled={!tokens || problem !== null || work !== "idle"}><Lightning size={18} weight="fill" /> Crash it</button>
          <Fingerprint draft={draft} work={work} outcome={outcome} />
          <div aria-live="polite"><Result outcome={outcome} draft={draft} problem={problem} /></div>
        </aside>
      </div>
    </main>
  );
}
