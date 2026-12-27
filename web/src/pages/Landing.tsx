import { useMemo, useRef } from "react";
import { Link } from "wouter";
import { Cheats } from "../components/Cheats";
import { JobRows } from "../components/JobRows";
import { LeafTile } from "../components/LeafTile";
import { OpenReport } from "../components/OpenReport";
import { PayDial } from "../components/PayDial";
import { ReportChart } from "../components/ReportChart";
import { ShrinkScene } from "../components/ShrinkScene";
import { WaysToMine } from "../components/WaysToMine";
import { Wordmark } from "../components/Wordmark";
import { jobByOrigin, jobs } from "../lib/jobs";
import { bestFor, byMostSaved, useLedger } from "../lib/ledger";
import { useScrollProgress } from "../lib/motion";
import { REPOSITORY } from "../lib/site";

const STRIP = 9;
const ROWS = 6;
const STORY = "135427";
const OPEN_REPORTS = new Set(jobs.map(({ origin }) => origin).filter((origin) => origin.startsWith("llvm-")).concat("126696", "135427", "161404"));

export function Landing() {
  const { ledger } = useLedger();
  const ranked = useMemo(() => byMostSaved(ledger), [ledger]);
  const reports = useMemo(() => ranked.filter(({ origin }) => OPEN_REPORTS.has(origin)), [ranked]);
  const strip = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useScrollProgress(strip, (progress) => {
    track.current?.style.setProperty("--slide", String(progress));
    track.current?.style.setProperty("--shrink", String(Math.min(1, Math.max(0, (progress - 0.12) / 0.45))));
  });
  const featured = jobByOrigin(STORY);
  if (!featured) return null;

  return (
    <main className="landing">
      <section className="hero">
        <h1><Wordmark live className="hero-mark" /></h1>
        <p className="hero-line">Miners compete to find the smallest program that still crashes the compiler.</p>
        <div className="hero-actions">
          <Link href={`/bench/${featured.id}`} className="button">Shrink one yourself</Link>
          <Link href="/rounds" className="text-link">Watch the rounds</Link>
        </div>
        <div ref={strip} className="strip">
          <div ref={track} className="strip-track">
            {ranked.slice(0, STRIP).map((job, index) => <LeafTile key={job.id} job={job} best={bestFor(job, ledger)} index={index} />)}
          </div>
        </div>
      </section>

      <section className="split why">
        <h2>A compiler bug waits until someone cuts it down</h2>
        <p>Rust has 177 open issues asking for a smaller example, and LLVM has 135. Shrinking one has no known best method. Checking one takes seconds. So we run it as a contest.</p>
      </section>

      <ShrinkScene job={featured} best={bestFor(featured, ledger)} />

      <section className="split">
        <h2>Almost two years open, still too long</h2>
        <p>This is a real Rust issue. The label asking for a smaller example is still on it.</p>
      </section>
      <OpenReport job={featured} best={bestFor(featured, ledger)} />

      <section className="split">
        <h2>{reports.length} open reports, cut further than the free tools</h2>
        <p>Each one was open at Rust or LLVM on December 27, 2026. The free tools ran with our own checker as their test, so everyone played by the same rules.</p>
      </section>
      <ReportChart jobs={reports} ledger={ledger} />

      <section className="split">
        <h2 className="thin">crashes</h2>
        <p>Each name is as heavy as its program is long. Hover one to see what it weighed when it was reported.</p>
      </section>
      <JobRows jobs={ranked.slice(0, ROWS)} ledger={ledger} />
      <p className="more"><Link className="button quiet" href="/bench">All {ranked.length} crashes</Link></p>

      <section className="split">
        <h2>Six ways to cheat, and what each one earns</h2>
        <p>We ran these against our own validator. The words in orange are its replies.</p>
      </section>
      <Cheats />

      <section className="split">
        <h2>Halve a program, earn a halving</h2>
        <p>Pay follows how many times you halve the best known answer. Two halvings in a round fill the miners' share. What nobody earns is burned.</p>
      </section>
      <PayDial />

      <section className="split" id="mine">
        <h2>Bring any method you like</h2>
        <p>A script, a model or an afternoon with a pencil. Every entry passes the same check.</p>
      </section>
      <WaysToMine />

      <section className="split">
        <h2>Got a crash of your own?</h2>
        <p>Paste a link to a Rust or LLVM bug report. The page finds the program in it, crashes it on four compiler versions and hands it to the bench. <Link href="/send" className="text-link">Send a crash</Link></p>
      </section>

      <footer className="footer">
        <Wordmark live className="footer-mark" />
        <div>
          <a href={REPOSITORY}>Source</a>
          <Link href="/rounds">Rounds</Link>
          <Link href="/bench">Bench</Link>
          <Link href="/send">Send a crash</Link>
          <span>Subnet 798 on the Bittensor testnet</span>
        </div>
      </footer>
    </main>
  );
}
