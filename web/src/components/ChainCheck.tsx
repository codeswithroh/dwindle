import { CheckCircle, Cube, WarningCircle } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { BLOCK_SECONDS, Chain, clockAt, expectedWeights, lastBlockOf, publicKey, sameWeights, type Clock, type WeightRow } from "../lib/chain";
import { minerName, type Ledger, type Round } from "../lib/ledger";

type Reading =
  | { state: "reading" }
  | { state: "failed"; reason: string }
  | { state: "read"; row: WeightRow; names: Map<number, string>; matches: boolean; block: number };

function useChain() {
  const chain = useRef<Chain | null>(null);
  const [clock, setClock] = useState<Clock | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    const live = new Chain();
    chain.current = live;
    let left = false;
    live.watch((block) => setClock(clockAt(block))).catch((error: Error) => !left && setFailure(error.message));
    return () => {
      left = true;
      live.close();
    };
  }, []);
  return { chain, clock, failure };
}

function timeLeft(blocks: number): string {
  const minutes = Math.max(0, Math.round((blocks * BLOCK_SECONDS) / 60));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

function RoundClock({ clock }: { clock: Clock }) {
  const left = clock.closes - clock.block;
  const passed = (clock.block - clock.opens) / (clock.closes - clock.opens);
  return (
    <div className="chain-clock">
      <p className="chain-block" key={clock.block}><Cube size={20} weight="fill" />{clock.block.toLocaleString("en")}</p>
      <span className="meter"><span style={{ transform: `scaleX(${Math.min(1, passed)})` }} /></span>
      <p>{left > 0 ? <>Round {clock.round} closes in <b>{timeLeft(left)}</b></> : <>Round {clock.round} is being opened</>}</p>
    </div>
  );
}

function OnChain({ reading, round }: { reading: Reading; round: Round }) {
  if (reading.state === "reading") return <div className="chain-row is-loading" aria-label="Reading the chain" />;
  if (reading.state === "failed") return <p className="chain-note"><WarningCircle size={20} />{reading.reason}. The ledger above still works.</p>;
  const total = [...reading.row.values()].reduce((sum, weight) => sum + weight, 0);
  return (
    <>
      <div className="chain-row">
        {[...reading.row].filter(([, weight]) => weight / total > 0.001).sort((a, b) => b[1] - a[1]).map(([uid, weight], index) => (
          <span key={uid} className={reading.names.has(uid) ? `chain-share tone-${index % 2 ? "ink" : "rust"}` : "chain-share is-burned"} style={{ flexGrow: weight }} title={`Seat ${uid}: ${weight} of ${total}`}>
            <b>{Math.round((weight / total) * 100)}%</b><i>{reading.names.get(uid) ?? "burned"}</i>
          </span>
        ))}
      </div>
      <p className={reading.matches ? "chain-note is-good" : "chain-note is-bad"}>
        {reading.matches ? <CheckCircle size={20} weight="fill" /> : <WarningCircle size={20} weight="fill" />}
        {reading.matches ? `Your browser read this from block ${reading.block.toLocaleString("en")}. It matches round ${round.index} to the last digit.` : "These weights do not match the ledger for this round."}
      </p>
    </>
  );
}

export function ChainCheck({ round, ledger }: { round: Round; ledger: Ledger }) {
  const { chain, clock, failure } = useChain();
  const [reading, setReading] = useState<Reading>({ state: "reading" });
  const known = clock !== null;
  const head = useRef(0);
  head.current = clock?.block ?? 0;
  useEffect(() => {
    if (!known || !chain.current) return;
    let stale = false;
    setReading({ state: "reading" });
    const block = Math.min(head.current, lastBlockOf(round));
    chain.current.weightsAt(block)
      .then(({ row, uids }) => {
        if (stale) return;
        const miners = [...new Set(round.awards.map((award) => award.miner))];
        const names = new Map(miners.flatMap((miner) => {
          const uid = uids.get(publicKey(miner));
          return uid === undefined ? [] : [[uid, minerName(miner, ledger)] as const];
        }));
        const expected = expectedWeights(round.awards, (miner) => uids.get(publicKey(miner)));
        setReading({ state: "read", row, names, block, matches: sameWeights(row, expected) });
      })
      .catch((error: Error) => !stale && setReading({ state: "failed", reason: error.message }));
    return () => { stale = true; };
  }, [known, round, ledger, chain]);

  return (
    <section className="chain-check" aria-label="What the chain says">
      <header>
        <h2>On the chain</h2>
        {clock && <RoundClock clock={clock} />}
      </header>
      <OnChain reading={failure ? { state: "failed", reason: failure } : reading} round={round} />
    </section>
  );
}
